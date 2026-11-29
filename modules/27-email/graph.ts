/**
 * graph.ts
 *
 * What it does: sends email through Microsoft 365 with Microsoft Graph, app-only (DECISIONS 358). OUTCOMES signs in as the Azure app (tenant ID, client ID and a secret held on the host), gets a short-lived token, and sends each message as the mailbox it is from.
 * Who calls it: the server's mailer (modules/00-platform/mailer.ts) and the tests. Depends on: types.ts. Pure apart from the fetch it is given.
 * Data flow: the settings, the secret and a message in; one call to Microsoft for a token (kept in memory until shortly before it ends) and one call to send; whether it worked, out.
 *
 * Rules:
 * - Rule (privacy): the secret is used only to ask Microsoft for a token. It is never returned, saved or logged, and neither is the token.
 * - Rule: a message is sent as the mailbox in its From address (POST /users/<from address>/sendMail). Azure decides which mailboxes the app may use, so restrict it to the reports mailbox there (SERVER-SETUP).
 * - Rule: Graph sends one body, so the HTML is sent and the plain-text part is dropped.
 * - Rule: Microsoft's answer is turned into a plain sentence saying what to fix, with no address in it. A call that does not answer in 10 seconds fails.
 */

import type { EmailSettings, Mailer, MailMessage, SendResult } from "./types.js";

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
const tokens = new Map<string, { value: string; until: number }>();

// What the person should do about the answer Microsoft gave.
export function graphProblem(status: number, body: unknown): string {
  const o = (body ?? {}) as { error?: unknown; error_description?: unknown };
  const err = typeof o.error === "object" && o.error !== null ? (o.error as { code?: string; message?: string }) : { code: typeof o.error === "string" ? o.error : "", message: "" };
  const said = `${String(o.error_description ?? "")} ${String(err.message ?? "")}`;
  if (/AADSTS7000215|AADSTS7000222/.test(said)) return "Azure refused the secret. It is wrong or has expired: make a new client secret and update the setting on the host.";
  if (/AADSTS700016/.test(said)) return "Azure does not know that client ID in this tenant. Check the client ID.";
  if (/AADSTS90002|AADSTS900023/.test(said)) return "Azure does not know that tenant ID. Check the tenant ID.";
  if (status === 401) return "Azure did not accept the sign-in. Check the tenant ID, client ID and secret.";
  if (status === 403 || err.code === "ErrorAccessDenied") return "The app is not allowed to send as this mailbox. Check that Mail.Send has admin consent and that the app's access policy includes this mailbox.";
  if (status === 404 || err.code === "ErrorInvalidUser" || err.code === "MailboxNotEnabledForRESTAPI") return "That mailbox was not found, or it cannot send by Graph. Use a real mailbox (a shared mailbox is fine) as the sender address.";
  if (status === 429) return "Microsoft asked to slow down. Try again in a few minutes.";
  return `Microsoft refused the message (${status}).`;
}

export function graphMailer(e: Pick<EmailSettings, "tenantId" | "clientId">, secret: string, fetchFn: Fetch = fetch as unknown as Fetch, nowMs: () => number = Date.now): Mailer {
  const key = `${e.tenantId}|${e.clientId}`;
  const call = (url: string, headers: Record<string, string>, body: string) => fetchFn(url, { method: "POST", headers, body, signal: AbortSignal.timeout(10_000) });
  async function token(): Promise<{ token: string } | { error: string }> {
    const hit = tokens.get(key);
    if (hit && hit.until > nowMs()) return { token: hit.value };
    const form = new URLSearchParams({ client_id: e.clientId ?? "", client_secret: secret, scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }).toString();
    const r = await call(`https://login.microsoftonline.com/${encodeURIComponent(e.tenantId ?? "")}/oauth2/v2.0/token`, { "content-type": "application/x-www-form-urlencoded" }, form);
    const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number };
    if (!r.ok || !j.access_token) return { error: graphProblem(r.status, j) };
    tokens.set(key, { value: j.access_token, until: nowMs() + Math.max(60, (j.expires_in ?? 3600) - 120) * 1000 });
    return { token: j.access_token };
  }
  return {
    async send(m: MailMessage): Promise<SendResult> {
      const t = await token();
      if ("error" in t) return { ok: false, error: t.error };
      const m1 = /^(?:"?([^"<]*?)"?\s*)?<([^>]+)>$/.exec(m.from), name = (m1?.[1] ?? "").trim(), address = (m1?.[2] ?? m.from).trim();
      const payload = { message: { subject: m.subject, body: { contentType: "HTML", content: m.html }, from: { emailAddress: { address, ...(name !== "" ? { name } : {}) } }, toRecipients: [{ emailAddress: { address: m.to } }], ...(m.replyTo !== "" ? { replyTo: [{ emailAddress: { address: m.replyTo } }] } : {}) }, saveToSentItems: true };
      const r = await call(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(address)}/sendMail`, { "content-type": "application/json", authorization: `Bearer ${t.token}` }, JSON.stringify(payload));
      if (r.ok) return { ok: true };
      if (r.status === 401) tokens.delete(key); // an expired or revoked token is asked for again next time
      return { ok: false, error: graphProblem(r.status, await r.json().catch(() => ({}))) };
    },
  };
}

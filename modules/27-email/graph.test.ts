/**
 * graph.test.ts
 *
 * What it does: tests and shows how Microsoft 365 sending through Graph works (DECISIONS 358) with a pretend Microsoft: the token request, the send call, what it says when Microsoft refuses, and that the secret never comes back. Invented IDs and addresses only.
 * Who calls it: vitest. Depends on: graph.ts, check.ts and the host's mailer (modules/00-platform/mailer.ts).
 */
import { describe, expect, it } from "vitest";
import { smtpMailerFor } from "../00-platform/mailer";
import { cleanEmailSettings } from "./check";
import { graphMailer, graphProblem } from "./graph";
import type { MailMessage } from "./types";

const TENANT = "11111111-2222-3333-4444-555555555555", CLIENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", SECRET = "invented-client-secret";
const msg: MailMessage = { from: "Sample Foundation <reports@example.org>", to: "donor@example.org", replyTo: "office@example.org", subject: "Hello", html: "<p>Hi</p>", text: "Hi" };
interface Call { url: string; headers: Record<string, string>; body: string }

function pretend(answers: { token?: { status: number; body: unknown }; send?: { status: number; body: unknown } } = {}) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init: { headers: Record<string, string>; body: string }) => {
    calls.push({ url, headers: init.headers, body: init.body });
    const a = url.includes("login.microsoftonline.com") ? answers.token ?? { status: 200, body: { access_token: "tok", expires_in: 3600 } } : answers.send ?? { status: 202, body: {} };
    return { ok: a.status < 300, status: a.status, json: async () => a.body };
  };
  return { calls, fetchFn: fetchFn as never };
}

describe("sending through Graph", () => {
  it("asks for a token with the secret, then sends as the From mailbox with the name, reply-to and HTML", async () => {
    const p = pretend();
    expect(await graphMailer({ tenantId: TENANT, clientId: CLIENT }, SECRET, p.fetchFn).send(msg)).toEqual({ ok: true });
    expect(p.calls[0]!.url).toBe(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`);
    expect(p.calls[0]!.body).toContain("grant_type=client_credentials");
    expect(p.calls[0]!.body).toContain("scope=https%3A%2F%2Fgraph.microsoft.com%2F.default");
    expect(p.calls[1]!.url).toBe("https://graph.microsoft.com/v1.0/users/reports%40example.org/sendMail");
    expect(p.calls[1]!.headers["authorization"]).toBe("Bearer tok");
    const sent = JSON.parse(p.calls[1]!.body);
    expect(sent.message).toMatchObject({ subject: "Hello", body: { contentType: "HTML", content: "<p>Hi</p>" }, from: { emailAddress: { address: "reports@example.org", name: "Sample Foundation" } }, toRecipients: [{ emailAddress: { address: "donor@example.org" } }], replyTo: [{ emailAddress: { address: "office@example.org" } }] });
  });
  it("reuses the token for the next message", async () => {
    const p = pretend();
    const m = graphMailer({ tenantId: "other.example.com", clientId: CLIENT }, SECRET, p.fetchFn);
    await m.send(msg); await m.send(msg);
    expect(p.calls.filter((c) => c.url.includes("login.microsoftonline.com"))).toHaveLength(1);
  });
  it("says what to fix when Azure refuses the secret, or the app may not send as the mailbox, and never repeats the secret or an address", async () => {
    const bad = pretend({ token: { status: 401, body: { error: "invalid_client", error_description: `AADSTS7000215: Invalid client secret provided ${SECRET}` } } });
    const r1 = await graphMailer({ tenantId: "t1.example.com", clientId: CLIENT }, SECRET, bad.fetchFn).send(msg);
    expect(r1).toMatchObject({ ok: false, error: expect.stringContaining("expired") });
    expect(JSON.stringify(r1)).not.toContain(SECRET);
    const denied = pretend({ send: { status: 403, body: { error: { code: "ErrorAccessDenied", message: "Access is denied for reports@example.org" } } } });
    const r2 = await graphMailer({ tenantId: "t2.example.com", clientId: CLIENT }, SECRET, denied.fetchFn).send(msg);
    expect(r2).toMatchObject({ ok: false, error: expect.stringContaining("not allowed to send as this mailbox") });
    expect(JSON.stringify(r2)).not.toContain("example.org");
  });
  it("turns other answers into plain sentences", () => {
    expect(graphProblem(404, { error: { code: "ErrorInvalidUser" } })).toContain("mailbox was not found");
    expect(graphProblem(429, {})).toContain("slow down");
    expect(graphProblem(500, null)).toContain("500");
  });
});

describe("the settings and the host", () => {
  const ok = { enabled: true, provider: "graph", tenantId: TENANT, clientId: CLIENT, secretName: "EMAIL_GRAPH_SECRET" };
  it("accepts a Graph set with no mail server, and refuses a tenant or client that is not a code", () => {
    expect(cleanEmailSettings(ok)).toMatchObject({ value: { provider: "graph", tenantId: TENANT, clientId: CLIENT } });
    expect(cleanEmailSettings({ ...ok, tenantId: "../x" })).toHaveProperty("error");
    expect(cleanEmailSettings({ ...ok, clientId: "nope" })).toHaveProperty("error");
    expect(cleanEmailSettings({ ...ok, clientId: "" })).toHaveProperty("error"); // on, but nothing to sign in with
    expect(cleanEmailSettings({ enabled: false, provider: "smtp" }, { ...ok, provider: "graph", host: "", port: 587, secure: false, username: "" } as never)).toMatchObject({ value: { provider: "smtp" } });
  });
  it("makes a Graph mailer only when sending is on, the ids are set and the secret is on the host", () => {
    const cfg = { email: { enabled: true, provider: "graph", host: "", port: 587, secure: false, username: "", secretName: "EMAIL_GRAPH_SECRET", tenantId: TENANT, clientId: CLIENT } } as never;
    expect(smtpMailerFor(cfg, {})).toBeNull();
    expect(smtpMailerFor(cfg, { EMAIL_GRAPH_SECRET: SECRET })).not.toBeNull();
    expect(smtpMailerFor({ email: { ...(cfg as { email: object }).email, clientId: "" } } as never, { EMAIL_GRAPH_SECRET: SECRET })).toBeNull();
  });
});

/**
 * mailer.ts
 *
 * What it does: the server's link to an organisation's mail (DECISIONS 357, 358): Microsoft 365 through Graph, or an SMTP server: makes a Mailer from the saved settings and the password held on the host, and gives the report page its code sender.
 * Who calls it: api/_server.ts (Deps.mailer), the outbox send actions (outcomes/outbox-send.ts), the report page handler and the replier. Depends on: nodemailer, the Graph mailer (modules/27-email/graph.ts), the email settings (modules/27-email) and http.ts.
 * Data flow: the organisation's saved settings and the host's environment in; a Mailer (or null) out. A message goes straight to the mail server and nothing about it is kept here.
 *
 * Rules:
 * - Rule (privacy): the password is read from the host setting the organisation named (it must start with EMAIL_), used to log in and never returned, saved or logged.
 * - Rule: with sending off, no host, no user name or no password on the host, there is no Mailer, so nothing can be sent by mistake.
 * - Rule: a connection that does not answer in a few seconds fails, so a request never hangs.
 */

import nodemailer from "nodemailer";
import { makeCodeSender } from "../27-email/code-mail.js";
import { graphMailer } from "../27-email/graph.js";
import { providerOf, type EmailSettings, type Mailer } from "../27-email/types.js";
import type { CodeSender } from "../25-report-page/sender.js";
import type { Outbox } from "../23-outbox/types.js";
import type { Deps } from "./http.js";
import type { OrgConfig } from "./store.js";

export function smtpMailerFor(config: OrgConfig, env: Record<string, string | undefined>): Mailer | null {
  const e: EmailSettings | undefined = config.email;
  if (!e || !e.enabled || !/^EMAIL_[A-Z0-9_]{1,40}$/.test(e.secretName)) return null;
  const pass = env[e.secretName];
  if (!pass) return null;
  // Rule (DECISIONS 358): Microsoft 365 through Graph, app-only, when that is chosen. The secret is the client secret of the Azure app.
  if (providerOf(e) === "graph") return e.tenantId && e.clientId ? graphMailer({ tenantId: e.tenantId, clientId: e.clientId }, pass) : null;
  if (e.host === "" || e.username === "") return null;
  const transport = nodemailer.createTransport({ host: e.host, port: e.port, secure: e.secure, requireTLS: !e.secure, auth: { user: e.username, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000 });
  return {
    async send(m) {
      try { await transport.sendMail({ from: m.from, to: m.to, ...(m.replyTo !== "" ? { replyTo: m.replyTo } : {}), subject: m.subject, text: m.text, html: m.html }); return { ok: true }; }
      catch (err) { return { ok: false, error: err instanceof Error ? err.message : "The mail server refused the message." }; }
    },
  };
}

// What a staff screen may know: whether sending could work now, and whether the host holds the password (never the password).
export function emailHostOf(d: Deps, config: OrgConfig, env: Record<string, string | undefined> = process.env): { ready: boolean; secretFound: boolean; codesByEmail: boolean } {
  const secretFound = config.email ? !!env[config.email.secretName] : false;
  const ready = d.mailer ? d.mailer(config) !== null : false;
  return { ready, secretFound, codesByEmail: codeSenderFor(d, config) !== undefined };
}

// The sender of codes for an organisation's report page: the one wired for the whole server (tests), or one made from the organisation's mail server.
export function codeSenderFor(d: Deps, config: OrgConfig): CodeSender | undefined {
  if (d.codeSender) return d.codeSender;
  const m = d.mailer?.(config);
  return m ? makeCodeSender(m, (config.outbox ?? {}) as Pick<Outbox, "senders" | "rules">) ?? undefined : undefined;
}

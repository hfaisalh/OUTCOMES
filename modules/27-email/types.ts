/**
 * types.ts
 *
 * What it does: the shapes of sending email from OUTCOMES (DECISIONS 357): the organisation's mail settings (Microsoft 365 or an SMTP server), one message, and the Mailer a server adapter must provide.
 * Who calls it: every file in this module, the server (modules/00-platform/mailer.ts and outcomes/outbox-send.ts), the report page handler and the Communications page. Depends on: nothing. Pure: types and small constants only.
 * Data flow: static. The settings are saved with the organisation's setup; the password is never part of them.
 *
 * Rules:
 * - Rule (privacy): the mail server's password is never saved with the setup, never sent to a page and never in a message or the change log. The setup holds only the NAME of a server setting (an environment variable on the host, such as EMAIL_PASSWORD) where the password lives.
 * - Rule: nothing is sent unless the organisation has switched sending on, a password is found on the server, and the sender used is marked Confirmed.
 */

export type Provider = "graph" | "smtp";
// provider "graph": Microsoft 365 through Microsoft Graph, app-only (tenantId, clientId and the secret on the host). "smtp": a mail server (host, port, username and the password on the host). A setup saved before there was a choice has no provider and is smtp.
export interface EmailSettings { enabled: boolean; provider?: Provider; host: string; port: number; secure: boolean; username: string; secretName: string; tenantId?: string; clientId?: string }
export interface MailMessage { from: string; to: string; replyTo: string; subject: string; html: string; text: string }
export type SendResult = { ok: true } | { ok: false; error: string };
export interface Mailer { send(m: MailMessage): Promise<SendResult> }

export const emptyEmailSettings = (): EmailSettings => ({ enabled: false, provider: "graph", host: "", port: 587, secure: false, username: "", secretName: "EMAIL_PASSWORD", tenantId: "", clientId: "" });
export const providerOf = (e: Pick<EmailSettings, "provider">): Provider => (e.provider === "graph" ? "graph" : "smtp");

// The most messages one press of Send will send, so a request ends well inside the server's time limit. Press again for the rest.
export const SEND_BATCH = 15;

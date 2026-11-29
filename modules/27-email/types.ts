/**
 * types.ts
 *
 * What it does: the shapes of sending email from OUTCOMES (DECISIONS 357): the organisation's mail server settings, one message, and the Mailer a server adapter must provide.
 * Who calls it: every file in this module, the server (modules/00-platform/mailer.ts and outcomes/outbox-send.ts), the report page handler and the Communications page. Depends on: nothing. Pure: types and small constants only.
 * Data flow: static. The settings are saved with the organisation's setup; the password is never part of them.
 *
 * Rules:
 * - Rule (privacy): the mail server's password is never saved with the setup, never sent to a page and never in a message or the change log. The setup holds only the NAME of a server setting (an environment variable on the host, such as EMAIL_PASSWORD) where the password lives.
 * - Rule: nothing is sent unless the organisation has switched sending on, a password is found on the server, and the sender used is marked Confirmed.
 */

export interface EmailSettings { enabled: boolean; host: string; port: number; secure: boolean; username: string; secretName: string }
export interface MailMessage { from: string; to: string; replyTo: string; subject: string; html: string; text: string }
export type SendResult = { ok: true } | { ok: false; error: string };
export interface Mailer { send(m: MailMessage): Promise<SendResult> }

export const emptyEmailSettings = (): EmailSettings => ({ enabled: false, host: "", port: 587, secure: false, username: "", secretName: "EMAIL_PASSWORD" });

// The most messages one press of Send will send, so a request ends well inside the server's time limit. Press again for the rest.
export const SEND_BATCH = 15;

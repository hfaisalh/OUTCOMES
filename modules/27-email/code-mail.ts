/**
 * code-mail.ts
 *
 * What it does: the email that carries a one-time code to a donor opening a report page, and the CodeSender the report page uses (DECISIONS 355, 357).
 * Who calls it: the server (modules/00-platform/mailer.ts) and the tests. Depends on: the CodeSender interface (modules/25-report-page/sender.ts), the sending rules and types.ts. Pure apart from the Mailer it is given.
 * Data flow: an address, a code and the organisation's name in; one short email sent; whether it went out, out.
 *
 * Rules:
 * - Rule: the code email is sent from the sender of progress reports when a rule fits and its sender is Confirmed, otherwise from the first confirmed sender. With none, codes by email are not available, and the page says so.
 * - Rule (privacy): the address is used only to send and is never logged or kept here.
 */

import type { Outbox } from "../23-outbox/types.js";
import type { CodeSender } from "../25-report-page/sender.js";
import { resolveSend } from "../26-senders/resolve.js";
import type { Mailer, MailMessage } from "./types.js";

const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export function codeMessage(from: string, replyTo: string, to: string, code: string, organisation: string): MailMessage {
  const who = organisation || "your supporter report";
  return {
    from, to, replyTo, subject: `Your code to open your report`,
    text: `Your code is ${code}\n\nUse it within 10 minutes to open your report from ${who}. If you did not ask for it, you can ignore this email.`,
    html: `<p>Your code is <b style="font-size:20px;letter-spacing:2px">${esc(code)}</b></p><p>Use it within 10 minutes to open your report from ${esc(who)}. If you did not ask for it, you can ignore this email.</p>`,
  };
}

// The address codes are sent from, or "" when no confirmed sender exists.
export function codeFrom(box: Pick<Outbox, "senders" | "rules">): { from: string; replyTo: string } | null {
  const r = resolveSend(box, { kind: "report", benefit: "", email: "", mergeValues: {} });
  if (r && r.confirmed) return { from: r.from, replyTo: r.replyTo };
  const s = (box.senders ?? []).find((x) => x.confirmed);
  return s ? { from: s.name !== "" ? `${s.name.replace(/[\r\n<>",;]/g, " ")} <${s.address}>` : s.address, replyTo: "" } : null;
}

export function makeCodeSender(mailer: Mailer, box: Pick<Outbox, "senders" | "rules">): CodeSender | null {
  const f = codeFrom(box);
  if (!f) return null;
  return { async send(to, code, organisation) { try { return (await mailer.send(codeMessage(f.from, f.replyTo, to, code, organisation))).ok; } catch { return false; } } };
}

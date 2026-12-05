/**
 * plan.ts
 *
 * What it does: decides, for each queued message, whether it can be emailed now and builds the email, or says in words why not (DECISIONS 357). It also sends a planned list through a Mailer, a few at a time, and says what happened to each.
 * Who calls it: the server (modules/00-platform/outcomes/outbox-send.ts) and the tests. Depends on: the sending rules (modules/26-senders), the finished email of a message (modules/23-outbox/file.ts) and types.ts. Pure apart from the Mailer it is given.
 * Data flow: the queued messages, the senders and rules, the library of templates and the kept donor addresses in; for each message either an email or a reason out; then the Mailer's answer for each.
 *
 * Rules:
 * - Rule: a message is emailed only when a sending rule fits it, its sender is marked Confirmed, the "to" is an email address, its template still exists, and a message that carries a password still holds it. Anything else is left queued with the reason, never sent half right.
 * - Rule: a result never holds an address or a password; a failure says what the mail server said, cut short.
 * - Rule: messages are sent one after another and at most SEND_BATCH in one go.
 */

import type { ReportField } from "../22-templates/fields.js";
import type { Template } from "../22-templates/templates.js";
import { finished } from "../23-outbox/file.js";
import type { Instruction, Outbox } from "../23-outbox/types.js";
import { resolveSend } from "../26-senders/resolve.js";
import { SEND_BATCH, type MailMessage, type Mailer } from "./types.js";

export interface Planned { id: string; message?: MailMessage; problem?: string }
export interface Sent { id: string; ok: boolean; note: string }

const ADDRESS = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

export function planSends(a: { box: Outbox; rows: Instruction[]; library: Template[]; extras: ReportField[]; emails: Record<string, string> | undefined }): Planned[] {
  return a.rows.map((i): Planned => {
    const email = a.box.settings.keepDonorEmail === true ? a.emails?.[i.donorId] ?? "" : "";
    const r = resolveSend(a.box, { kind: i.kind, benefit: i.benefit, email, mergeValues: i.mergeValues });
    if (!r) return { id: i.id, problem: "No sending rule fits this message. Add one under Who messages come from." };
    if (!r.confirmed) return { id: i.id, problem: `The sender ${r.fromAddress} is not marked Confirmed.` };
    if (!ADDRESS.test(r.to)) return { id: i.id, problem: "There is no email address to send to: the organisation does not keep donor email, or this donor has none." };
    if (i.flags["with_password"] === true && (i.access?.passwordPlain ?? "") === "") return { id: i.id, problem: "Its password was in an earlier download. Make a new link and password first." };
    const f = finished(i, a.library, a.extras);
    if (f.problem) return { id: i.id, problem: "Its template is not in your templates any more." };
    return { id: i.id, message: { from: r.from, to: r.to, replyTo: r.replyTo, subject: i.subject, html: f.html, text: f.text } };
  });
}

// What the mail server said, short and without anything that could be an address.
const brief = (e: string): string => e.replace(/[\w.+-]+@[\w.-]+/g, "(address)").replace(/\s+/g, " ").trim().slice(0, 160);

export async function sendPlanned(mailer: Mailer, planned: Planned[]): Promise<{ sent: Sent[]; left: Planned[] }> {
  const ready = planned.filter((p) => p.message), now = ready.slice(0, SEND_BATCH);
  const sent: Sent[] = [];
  for (const p of now) {
    try {
      const r = await mailer.send(p.message as MailMessage);
      sent.push({ id: p.id, ok: r.ok, note: r.ok ? "Sent by Amal Platform" : `Not sent: ${brief(r.error)}` });
    } catch (e) { sent.push({ id: p.id, ok: false, note: `Not sent: ${brief(e instanceof Error ? e.message : "unknown error")}` }); }
  }
  return { sent, left: [...planned.filter((p) => !p.message), ...ready.slice(SEND_BATCH)] };
}

/**
 * outbox-send.ts
 *
 * What it does: the server side of sending email from OUTCOMES (DECISIONS 357): save the mail server settings, send a test email, and send the queued messages (obx-email-save, obx-email-test, obx-send).
 * Who calls it: the action table (outcomes/table.ts). Depends on: the outbox rules (modules/23-outbox), the sender rules (modules/26-senders), the email rules (modules/27-email), the mailer (../mailer.ts) and the context.
 * Data flow: a request and the saved setup in; for a send, a few emails to the organisation's mail server, the messages marked sent (and the Report step recorded) or left queued with the reason, one line in the change log with a count, and the page's answer out.
 *
 * Rules:
 * - Rule: sending needs the outbox switch, the organisation's own switch for sending, a password on the host and a Confirmed sender. A message that cannot be sent stays queued with the reason, so nothing is lost.
 * - Rule: Send needs confirm:true in the request, so a stray call cannot email donors. The page asks for a second press first.
 * - Rule: one press sends at most SEND_BATCH messages, then says how many are left.
 * - Rule (privacy): no address, password or message text is written to the change log or the answer; only counts.
 */

import { sendsOut } from "../../20-platform/org-kinds.js";
import { forgetPasswords } from "../../25-report-page/links.js";
import { markStatus } from "../../23-outbox/outbox.js";
import { applyOutboxRequest } from "../../23-outbox/request.js";
import { cleanEmailSettings } from "../../27-email/check.js";
import { codeFrom } from "../../27-email/code-mail.js";
import { mayLeave } from "../../23-outbox/approval.js";
import { planSends, sendPlanned } from "../../27-email/plan.js";
import { emptyEmailSettings, SEND_BATCH } from "../../27-email/types.js";
import { featureOn } from "../../20-platform/features.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";
import { emailHostOf } from "../mailer.js";
import { worldOf } from "./outbox.js";
import { replier } from "./state.js";

const log = async (c: OutCtx, action: string, record: Record<string, unknown>): Promise<void> => {
  try { await c.d.store.addChanges(c.org, [{ at: c.at, by: c.a.claims.name, action, section: "outbox", key: "", change: "added", record }]); } catch (e) { console.error("change log not written", e); }
};

export async function emailSave(c: OutCtx): Promise<HttpResponse> {
  const { config, b, save, fail } = c;
  if (!featureOn(config.features, "outbox")) return fail("The communications outbox is not switched on for this organisation.");
  const r = cleanEmailSettings(b, config.email ?? emptyEmailSettings());
  if ("error" in r) return fail(r.error);
  const next = { ...config, email: r.value };
  await save(next);
  await log(c, "obx-email-save", { enabled: r.value.enabled }); // Rule: no host, user or password in the log
  // The page is answered from the settings just saved, so it shows at once whether sending is ready.
  const fresh = replier(c.S, next, c.behind, c.todayStr, true, emailHostOf(c.d, next));
  return fresh({ outboxNote: { message: r.value.enabled ? "Saved. Sending is switched on." : "Saved. Sending is off." } });
}

export async function emailTest(c: OutCtx): Promise<HttpResponse> {
  const { d, config, S, b, fail, reply } = c;
  if (!featureOn(config.features, "outbox")) return fail("The communications outbox is not switched on for this organisation.");
  const mailer = d.mailer?.(config);
  if (!mailer) return fail("Sending is not ready: switch it on, fill in the server and user name, and put the password on the host under the setting name shown.");
  const from = codeFrom(S.outbox);
  const to = typeof b["to"] === "string" ? b["to"].trim() : "";
  if (!from) return fail("Add a sender and tick Confirmed first, so the test has an address to come from.");
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(to)) return fail("Type one email address to send the test to.");
  const r = await mailer.send({ from: from.from, to, replyTo: from.replyTo, subject: "A test email from Amal Platform", text: "This is a test email from Amal Platform. If you can read it, sending works.", html: "<p>This is a test email from Amal Platform. If you can read it, sending works.</p>" });
  if (!r.ok) return fail(`The mail server did not accept the test: ${r.error.replace(/[\w.+-]+@[\w.-]+/g, "(address)").slice(0, 160)}`);
  await log(c, "obx-email-test", { sent: 1 });
  return reply({ outboxNote: { message: "The test email was sent. Check the inbox (and the spam folder)." } });
}

export async function outboxSend(c: OutCtx): Promise<HttpResponse> {
  const { d, config, S, b, a, at, fail, save, reply } = c;
  if (!featureOn(config.features, "outbox")) return fail("The communications outbox is not switched on for this organisation.");
  // Rule (DECISIONS 469): nothing leaves a Stage. It holds real donors and is not live yet.
  if (!sendsOut(config.orgKind)) return fail("This organisation is a Stage, so nothing is sent to donors. Messages wait here until it is made live.");
  if (b["confirm"] !== true) return fail("Press Send twice to confirm: this emails donors.");
  const mailer = d.mailer?.(config);
  if (!mailer) return fail("Sending is not ready: switch it on, fill in the server and user name, and put the password on the host under the setting name shown.");
  const want = Array.isArray(b["ids"]) ? new Set((b["ids"] as unknown[]).filter((x): x is string => typeof x === "string")) : null;
  // Rule (DECISIONS 514): only a message a person has approved is sent.
  const waiting = S.outbox.records.filter((i) => i.status === "queued" && (want === null || want.has(i.id)));
  const rows = waiting.filter(mayLeave);
  if (rows.length === 0) return fail(waiting.length > 0 ? `${waiting.length} message${waiting.length === 1 ? " waits" : "s wait"} for approval. Approve ${waiting.length === 1 ? "it" : "them"} first, then send.` : want ? "Choose at least one message that is waiting." : "There is nothing waiting to send.");
  const planned = planSends({ box: S.outbox, rows, library: S.templates.records, extras: (await worldOf(c)).extras, emails: config.donorEmails });
  const { sent, left } = await sendPlanned(mailer, planned);
  const okIds = sent.filter((x) => x.ok).map((x) => x.id);
  let box = S.outbox, progress = S.progress.records, said = "";
  if (okIds.length > 0) {
    const r = applyOutboxRequest({ ...(await worldOf(c)), box }, { action: "obx-mark", status: "sent", ids: okIds, note: "Sent by Amal Platform" }, a.claims.name, at);
    if (r && !("error" in r)) { box = forgetPasswords(r.box, okIds); if (r.progress) progress = r.progress; said = r.note.message; } // Rule: the plain password goes once its message is sent, as after a download
  }
  for (const note of new Set(sent.filter((x) => !x.ok).map((x) => x.note))) box = markStatus(box, sent.filter((x) => !x.ok && x.note === note).map((x) => x.id), "failed", at, note).value;
  S.outbox = box; S.progress = { records: progress };
  const stuck = new Map<string, number>();
  for (const p of left.filter((x) => x.problem)) stuck.set(p.problem as string, (stuck.get(p.problem as string) ?? 0) + 1);
  const later = left.filter((x) => x.message).length;
  const failed = sent.length - okIds.length;
  const parts = [`${okIds.length} sent`, failed > 0 ? `${failed} failed (see the note on each)` : "", later > 0 ? `${later} more are ready: press Send again (${SEND_BATCH} at a time)` : "", stuck.size > 0 ? `${[...stuck.values()].reduce((x, y) => x + y, 0)} left queued` : ""].filter(Boolean);
  await log(c, "obx-send", { sent: okIds.length, failed, queuedLeft: left.length });
  await save({ ...config, outbox: S.outbox, progress: S.progress });
  return reply({ outboxNote: { message: `${parts.join(". ")}.${said.includes("Report step") ? ` ${said.slice(said.indexOf("The Report step"))}` : ""}`, problems: [...stuck].map(([why, n]) => `${n} left queued: ${why}`) } });
}

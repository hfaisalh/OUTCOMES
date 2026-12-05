/**
 * request.ts
 *
 * What it does: applies one request of the Communications page to the outbox (DECISIONS 352): build what is due, download a file, mark messages sent or failed, apply a results file, remove a queued one, set the page addresses. It is the whole of what the server and the demo do, so both behave the same.
 * Who calls it: the server (modules/00-platform/outcomes/outbox.ts) and the demo (app/communications/communications-demo.ts). Depends on: build.ts, file.ts, outbox.ts, results.ts and record-reports.ts. Pure: the records come in, the new outbox comes out. Saving, the change log and the permission are the caller's.
 * Data flow: the outbox, the records of the organisation, the library, the settings and the request in; the new outbox, the new Progress records if a step was recorded, a note for the screen and a file for a download out.
 *
 * Rules:
 * - Rule: a download with no IDs takes everything queued and approved; with IDs it takes those, leaving out any that still wait for approval (DECISIONS 514). It marks queued rows exported and says how many were in the file.
 * - Rule: when a progress report becomes sent, the Report step is recorded once through Progress (record-reports.ts), and the note says so.
 * - Rule (DECISIONS 355): a download puts the donor's email in the file only when the organisation keeps donor email, takes the plain password out of the messages it carried, and says so when a message has no password left to give.
 * - Rule: revoking or reissuing a link changes the message and nothing else; the server writes one line in the change log with the count and never a secret.
 * - Rule: a request this file does not know returns nothing, so the caller can say it is not understood.
 */

import type { ReportField } from "../22-templates/fields.js";
import type { Template } from "../22-templates/templates.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import { applyApproval, needsApproval } from "./approval.js";
import { buildInstructions, type Skipped } from "./build.js";
import type { GatherInput } from "./facts.js";
import { exportFile, type Exported, type Format, type Mode } from "./file.js";
import { addInstructions, applyOutboxAction, markExported } from "./outbox.js";
import { recordReportSteps } from "./record-reports.js";
import { forgetPasswords, reissueLink, revokeLinks } from "../25-report-page/links.js";
import { applyResults, MAX_RESULT_ROWS, type ResultRow } from "./results.js";
import { cleanSenders } from "../26-senders/check.js";
import { resolveSend, sendProblems } from "../26-senders/resolve.js";
import { kindLabel, type Kind, type Outbox } from "./types.js";

export interface World {
  box: Outbox; gather: GatherInput; library: Template[]; graceDays: number; renewalDays: number; orgName: string; extras: ReportField[]; newToken: () => string;
  org?: string; // the organisation id, for report links
  everyGift?: boolean; // remind every late gift (DECISIONS 399)
  newPassword?: () => string; // makes a report password
  hash?: (plain: string) => string; // hashes a password to keep. Absent (the demo): no hash is kept and the page cannot be opened
  emails?: Record<string, string>; // the kept donor addresses by donor ID, only when the organisation keeps them
}
export interface Note { message: string; skipped?: Skipped[]; unknown?: string[]; problems?: string[] }
export type Outcome = { box: Outbox; progress?: ProgressEntry[]; note: Note; file?: Exported; exported?: number; logged?: { action: string; key: string; count: number } } | { error: string };

const rowsOf = (v: unknown): ResultRow[] => (Array.isArray(v) ? v.slice(0, MAX_RESULT_ROWS).flatMap((r) => {
  const o = (r ?? {}) as Record<string, unknown>;
  return typeof o["id"] === "string" && (o["status"] === "sent" || o["status"] === "failed") ? [{ id: o["id"], status: o["status"] as "sent" | "failed", sentAt: String(o["sentAt"] ?? ""), note: String(o["note"] ?? "").slice(0, 300) }] : [];
}) : []);

export function applyOutboxRequest(w: World, body: Record<string, unknown>, by: string, at: string): Outcome | null {
  const action = String(body["action"] ?? "");
  const { box } = w;
  const protection = box.settings.protection ?? "code";

  if (action === "obx-build") {
    const settings = { ...box.settings, organisation: box.settings.organisation || w.orgName };
    const r = buildInstructions({ ...w.gather, ...(w.everyGift ? { everyGift: true } : {}), library: w.library, settings, graceDays: w.graceDays, renewalDays: w.renewalDays, nowIso: at, newToken: w.newToken, extras: w.extras, ...(w.org ? { org: w.org } : {}), ...(w.newPassword ? { newPassword: w.newPassword } : {}), protection }, box.records);
    const hashed = w.hash ? r.fresh.map((i) => (i.access && i.access.passwordPlain !== "" ? { ...i, access: { ...i.access, passwordHash: (w.hash as (p: string) => string)(i.access.passwordPlain) } } : i)) : r.fresh;
    const added = addInstructions(box, hashed, at);
    const unset = added.added > 0 && settings.baseUrl === "" ? " The report page address is not set yet, so the links are not complete: set it under Where the links point before you download." : "";
    return { box: added.value, note: { message: `${added.added === 0 ? "Nothing new is due." : `${added.added} message${added.added === 1 ? "" : "s"} made.`}${unset}`, skipped: r.skipped } };
  }

  if (action === "obx-export") {
    const format: Format = body["format"] === "json" ? "json" : "csv", mode: Mode = body["mode"] === "ready" ? "ready" : "fields";
    const want = Array.isArray(body["ids"]) ? new Set((body["ids"] as unknown[]).filter((x): x is string => typeof x === "string")) : null;
    // Rule (DECISIONS 514): a message that still waits goes into a file only once a person has approved it. One already exported, sent or failed can be downloaded again.
    const asked = box.records.filter((i) => (want ? want.has(i.id) : i.status === "queued"));
    const rows = asked.filter((i) => !needsApproval(i));
    const held = asked.length - rows.length;
    if (rows.length === 0) return { error: held > 0 ? `${held} message${held === 1 ? " waits" : "s wait"} for approval. Approve ${held === 1 ? "it" : "them"} first, then download.` : want ? "Choose at least one message." : "There is nothing waiting to download." };
    const keep = box.settings.keepDonorEmail === true;
    // Rule (DECISIONS 356): the sending rules fill From, Reply-to and the email column of the file at download, so a change to a rule applies to messages already queued.
    const withDonor = rows.map((i) => ({ ...i, email: keep ? w.emails?.[i.donorId] ?? "" : "" }));
    const sends = box.senders !== undefined || box.rules !== undefined ? withDonor.map((i) => ({ i, r: resolveSend(box, i) })) : withDonor.map((i) => ({ i, r: null }));
    const file = exportFile({ rows: sends.map(({ i, r }) => (r ? { ...i, fromProfile: r.from, replyToProfile: r.replyTo, email: r.to } : i)), format, mode, library: w.library, extras: w.extras, at });
    const noPassword = rows.filter((i) => i.flags["with_password"] === true && (i.access?.passwordPlain ?? "") === "").length;
    const problems = [...file.problems, ...sendProblems(box, withDonor, (k) => kindLabel(k as Kind)), ...(noPassword > 0 ? [`${noPassword} message${noPassword === 1 ? " no longer holds its password" : "s no longer hold their password"}, because ${noPassword === 1 ? "it was" : "they were"} in an earlier download. Reissue ${noPassword === 1 ? "it" : "them"} to make a new link and password.`] : [])];
    const ids = rows.map((i) => i.id);
    return { box: forgetPasswords(markExported(box, ids, at), ids), file, exported: rows.length, note: { message: `${rows.length} message${rows.length === 1 ? "" : "s"} in the file.${held > 0 ? ` ${held} left out: not approved yet.` : ""}`, problems } };
  }

  if (action === "obx-results" || action === "obx-mark") {
    const before = new Map(box.records.map((i) => [i.id, i.status]));
    let next = box, message = "", unknown: string[] = [];
    if (action === "obx-results") {
      const rows = rowsOf(body["rows"]);
      if (rows.length === 0) return { error: "The file has no rows with a status of sent or failed." };
      const r = applyResults(box, rows, at);
      next = r.value; message = r.message; unknown = r.unknown;
    } else {
      const r = applyOutboxAction(box, body, at);
      if (!r) return null;
      if ("error" in r) return { error: r.error };
      next = r.value; message = r.message;
    }
    const nowSent = next.records.filter((i) => i.status === "sent" && before.get(i.id) !== "sent");
    const rec = nowSent.some((i) => i.kind === "report") ? recordReportSteps(w.gather, nowSent, by, at) : { progress: w.gather.progress, taken: 0 };
    const said = rec.taken > 0 ? `${message} The Report step was recorded for ${rec.taken} gift${rec.taken === 1 ? "" : "s"}.` : message;
    return { box: next, ...(rec.taken > 0 ? { progress: rec.progress } : {}), note: { message: said, unknown } };
  }

  if (action === "obx-approve") {
    const r = applyApproval(box, body, by, at);
    if ("error" in r) return { error: r.error };
    return { box: r.value, note: { message: r.message }, logged: { action: body["off"] === true ? "obx-approve-off" : "obx-approve", key: "", count: r.changed } };
  }

  if (action === "obx-senders") {
    const r = cleanSenders(body);
    if ("error" in r) return { error: r.error };
    return { box: { ...box, senders: r.value.senders, rules: r.value.rules }, note: { message: `Saved: ${r.value.senders.length} sender${r.value.senders.length === 1 ? "" : "s"} and ${r.value.rules.length} rule${r.value.rules.length === 1 ? "" : "s"}.` }, logged: { action: "obx-senders", key: "", count: r.value.senders.length } };
  }

  if (action === "obx-revoke") {
    const ids = Array.isArray(body["ids"]) ? new Set((body["ids"] as unknown[]).filter((x): x is string => typeof x === "string")) : new Set<string>();
    const donor = typeof body["donorId"] === "string" ? (body["donorId"] as string) : "";
    if (ids.size === 0 && donor === "") return { error: "Choose a message, or a donor, to switch the links off." };
    const r = revokeLinks(box, (i) => (donor !== "" ? i.donorId === donor : ids.has(i.id)), at);
    if (r.changed === 0) return { error: "Nothing to switch off: those links are already off." };
    return { box: r.value, note: { message: `${r.changed} link${r.changed === 1 ? "" : "s"} switched off. A donor who opens one is told it does not work.` }, logged: { action: "obx-revoke", key: donor !== "" ? `donor:${donor}` : [...ids][0] ?? "", count: r.changed } };
  }

  if (action === "obx-reissue") {
    const id = typeof body["id"] === "string" ? (body["id"] as string) : "";
    if (!w.org) return { error: "A new link cannot be made here." };
    const plain = w.newPassword?.() ?? "";
    const r = reissueLink(box, id, { token: w.newToken(), password: plain, hash: plain !== "" && w.hash ? w.hash(plain) : "" }, w.org, at);
    if ("error" in r) return { error: r.error };
    return { box: r.value, note: { message: "A new link and password were made, and the old ones stopped working. The message is queued again: download it to send the new link." }, logged: { action: "obx-reissue", key: id, count: 1 } };
  }

  const r = applyOutboxAction(box, body, at);
  if (!r) return null;
  return "error" in r ? { error: r.error } : { box: r.value, note: { message: r.message } };
}

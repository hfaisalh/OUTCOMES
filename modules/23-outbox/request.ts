/**
 * request.ts
 *
 * What it does: applies one request of the Communications page to the outbox (DECISIONS 352): build what is due, download a file, mark messages sent or failed, apply a results file, remove a queued one, set the page addresses. It is the whole of what the server and the demo do, so both behave the same.
 * Who calls it: the server (modules/00-platform/outcomes/outbox.ts) and the demo (app/communications/communications-demo.ts). Depends on: build.ts, file.ts, outbox.ts, results.ts and record-reports.ts. Pure: the records come in, the new outbox comes out. Saving, the change log and the permission are the caller's.
 * Data flow: the outbox, the records of the organisation, the library, the settings and the request in; the new outbox, the new Progress records if a step was recorded, a note for the screen and a file for a download out.
 *
 * Rules:
 * - Rule: a download with no IDs takes everything queued; with IDs it takes those. It marks queued rows exported and says how many were in the file.
 * - Rule: when a progress report becomes sent, the Report step is recorded once through Progress (record-reports.ts), and the note says so.
 * - Rule: a request this file does not know returns nothing, so the caller can say it is not understood.
 */

import type { ReportField } from "../22-templates/fields.js";
import type { Template } from "../22-templates/templates.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import { buildInstructions, type Skipped } from "./build.js";
import type { GatherInput } from "./facts.js";
import { exportFile, type Exported, type Format, type Mode } from "./file.js";
import { addInstructions, applyOutboxAction, markExported } from "./outbox.js";
import { recordReportSteps } from "./record-reports.js";
import { applyResults, MAX_RESULT_ROWS, type ResultRow } from "./results.js";
import type { Outbox } from "./types.js";

export interface World { box: Outbox; gather: GatherInput; library: Template[]; graceDays: number; renewalDays: number; orgName: string; extras: ReportField[]; newToken: () => string }
export interface Note { message: string; skipped?: Skipped[]; unknown?: string[]; problems?: string[] }
export type Outcome = { box: Outbox; progress?: ProgressEntry[]; note: Note; file?: Exported; exported?: number } | { error: string };

const rowsOf = (v: unknown): ResultRow[] => (Array.isArray(v) ? v.slice(0, MAX_RESULT_ROWS).flatMap((r) => {
  const o = (r ?? {}) as Record<string, unknown>;
  return typeof o["id"] === "string" && (o["status"] === "sent" || o["status"] === "failed") ? [{ id: o["id"], status: o["status"] as "sent" | "failed", sentAt: String(o["sentAt"] ?? ""), note: String(o["note"] ?? "").slice(0, 300) }] : [];
}) : []);

export function applyOutboxRequest(w: World, body: Record<string, unknown>, by: string, at: string): Outcome | null {
  const action = String(body["action"] ?? "");
  const { box } = w;

  if (action === "obx-build") {
    const settings = { ...box.settings, organisation: box.settings.organisation || w.orgName };
    const r = buildInstructions({ ...w.gather, library: w.library, settings, graceDays: w.graceDays, renewalDays: w.renewalDays, nowIso: at, newToken: w.newToken, extras: w.extras }, box.records);
    const added = addInstructions(box, r.fresh, at);
    const unset = added.added > 0 && settings.baseUrl === "" ? " The report page address is not set yet, so the links are not complete: set it under Where the links point before you download." : "";
    return { box: added.value, note: { message: `${added.added === 0 ? "Nothing new is due." : `${added.added} message${added.added === 1 ? "" : "s"} made.`}${unset}`, skipped: r.skipped } };
  }

  if (action === "obx-export") {
    const format: Format = body["format"] === "json" ? "json" : "csv", mode: Mode = body["mode"] === "ready" ? "ready" : "fields";
    const want = Array.isArray(body["ids"]) ? new Set((body["ids"] as unknown[]).filter((x): x is string => typeof x === "string")) : null;
    const rows = box.records.filter((i) => (want ? want.has(i.id) : i.status === "queued"));
    if (rows.length === 0) return { error: want ? "Choose at least one message." : "There is nothing queued to download." };
    const file = exportFile({ rows, format, mode, library: w.library, extras: w.extras, at });
    return { box: markExported(box, rows.map((i) => i.id), at), file, exported: rows.length, note: { message: `${rows.length} message${rows.length === 1 ? "" : "s"} in the file.`, problems: file.problems } };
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

  const r = applyOutboxAction(box, body, at);
  if (!r) return null;
  return "error" in r ? { error: r.error } : { box: r.value, note: { message: r.message } };
}

/**
 * results.ts
 *
 * What it does: reads the results file an organisation brings back from its mailing tool (DECISIONS 352): a CSV with instruction_id, status (sent or failed), and optionally sent_at and note, and applies it to the outbox. A row that matches no instruction is listed, never guessed at.
 * Who calls it: the Communications page (it reads the file in the browser and sends the rows), the server (the obx-results request), the demo and the tests. Depends on: outbox.ts and the CSV reader. Pure.
 * Data flow: the CSV text in; the rows and what was wrong with the file out. Then the rows and the outbox in; the new outbox and a plain report out.
 *
 * Rules:
 * - Rule: the file must have an instruction_id column and a status column. A status other than sent or failed is listed as not understood and changes nothing.
 * - Rule: an ID that is not in the outbox is listed and ignored. Nothing is matched by donor name or by guessing.
 * - Rule: a row for a message that is already sent changes nothing, and a failed one may be marked sent when a later file says so.
 * - Rule: sent_at is used as the time of the change if it is a date (YYYY-MM-DD) or a date and time, otherwise the time of the upload is used.
 */

import { parseCsv, toRecords } from "../01-data-mapping/csv.js";
import { markStatus } from "./outbox.js";
import type { Outbox, Status } from "./types.js";

export interface ResultRow { id: string; status: "sent" | "failed"; sentAt: string; note: string }
export const MAX_RESULT_ROWS = 5000;

export function parseResults(text: string): { rows: ResultRow[]; problems: string[] } {
  const { headers, records } = toRecords(parseCsv(text.replace(/^﻿/, "")));
  const lower = headers.map((h) => h.trim().toLowerCase());
  if (!lower.includes("instruction_id") || !lower.includes("status")) return { rows: [], problems: ["The file needs a column called instruction_id and a column called status."] };
  const col = (r: Record<string, string>, name: string): string => r[headers[lower.indexOf(name)] ?? ""] ?? "";
  const rows: ResultRow[] = [], problems: string[] = [];
  records.slice(0, MAX_RESULT_ROWS).forEach((r, n) => {
    const id = col(r, "instruction_id").trim(), status = col(r, "status").trim().toLowerCase();
    if (id === "" && status === "") return;
    if (status !== "sent" && status !== "failed") { problems.push(`Row ${n + 2}: the status "${status.slice(0, 30)}" is not sent or failed, so it was left out.`); return; }
    rows.push({ id, status, sentAt: col(r, "sent_at").trim(), note: col(r, "note").trim() });
  });
  if (records.length > MAX_RESULT_ROWS) problems.push(`Only the first ${MAX_RESULT_ROWS} rows were read.`);
  return { rows, problems };
}

const when = (sentAt: string, at: string): string => (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?Z?)?$/.test(sentAt) ? (sentAt.length === 10 ? `${sentAt}T00:00:00.000Z` : sentAt.replace(" ", "T")) : at);

export function applyResults(box: Outbox, rows: ResultRow[], at: string): { value: Outbox; changed: number; unknown: string[]; message: string } {
  let cur = box, changed = 0;
  const unknown: string[] = [];
  const known = new Set(box.records.map((i) => i.id));
  for (const r of rows) {
    if (!known.has(r.id)) { unknown.push(r.id); continue; }
    const done = markStatus(cur, [r.id], r.status as Status, when(r.sentAt, at), r.note);
    cur = done.value; changed += done.changed;
  }
  const bits = [`${changed} updated`, ...(unknown.length > 0 ? [`${unknown.length} not found in the outbox`] : [])];
  return { value: cur, changed, unknown, message: `${bits.join(", ")}.` };
}

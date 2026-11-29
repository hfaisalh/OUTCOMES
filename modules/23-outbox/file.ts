/**
 * file.ts
 *
 * What it does: turns instructions into the file an organisation loads into its own mailing tool (DECISIONS 352): a CSV (UTF-8 with a byte order mark, so Excel reads it) or JSON, one row per message. "Fields only" gives the values and lets the receiving tool own the design. "Ready to send" adds the finished HTML and plain text, merged by OUTCOMES from the template.
 * Who calls it: the server (the obx-export request), the demo and the tests. Depends on: types.ts, the template rules (merge and plain text) and the catalogue. Pure.
 * Data flow: the chosen instructions, the template library and the format and mode in; the file's text and name out.
 *
 * Rules:
 * - Rule: the columns are fixed and in this order: instruction_id, kind, send_date, donor_id, donor_name, email, gift_key, benefit, template_id, template_name, subject, report_link, from, reply_to, status, then one column for each other field of the catalogue (the benefit and the report link are not repeated, so no name appears twice), then one column for each condition as yes or no, named if_<condition>. Ready to send adds html and plain_text at the end.
 * - Rule (privacy): the email column is always there. It is empty unless the organisation keeps donor email and the caller filled it for the download (DECISIONS 355), so an organisation that will not share contacts matches the donor ID on its own side.
 * - Rule (safety): a cell that a spreadsheet could read as a formula (it starts with =, +, - or @, or a tab or carriage return) gets a leading apostrophe, so a donor's display name can never run as one.
 */

import { CONDITIONS, FIELDS } from "../22-templates/fields.js";
import type { ReportField } from "../22-templates/fields.js";
import { toPlainText } from "../22-templates/plain-text.js";
import { renderTemplate } from "../22-templates/render.js";
import type { Template } from "../22-templates/templates.js";
import { knownOf } from "../22-templates/validate.js";
import type { Instruction } from "./types.js";

export type Format = "csv" | "json";
export type Mode = "fields" | "ready";
export interface ExportInput { rows: Instruction[]; format: Format; mode: Mode; library: Template[]; extras?: ReportField[]; at: string }
export interface Exported { content: string; filename: string; mime: string; problems: string[] }

export const BASE_COLUMNS = ["instruction_id", "kind", "send_date", "donor_id", "donor_name", "email", "gift_key", "benefit", "template_id", "template_name", "subject", "report_link", "from", "reply_to", "status"] as const;
// A field already in the fixed columns (the benefit, the report link) is not repeated, so no column name appears twice.
export const mergeColumns = (): string[] => FIELDS.map((f) => f.id).filter((id) => !(BASE_COLUMNS as readonly string[]).includes(id));
export const flagColumns = (): string[] => CONDITIONS.map((c) => `if_${c.id}`);
export const columnsFor = (mode: Mode): string[] => [...BASE_COLUMNS, ...mergeColumns(), ...flagColumns(), ...(mode === "ready" ? ["html", "plain_text"] : [])];

// --- One cell ---
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

// --- The finished email of one instruction ---
export function finished(i: Instruction, library: Template[], extras: ReportField[]): { html: string; text: string; problem: string } {
  const t = library.find((x) => x.id === i.templateId);
  if (!t) return { html: "", text: "", problem: `${i.id}: its template is not in your templates any more, so it has no finished email.` };
  const html = renderTemplate(t.html, knownOf(extras), { values: i.mergeValues, flags: i.flags }).text;
  return { html, text: toPlainText(html), problem: "" };
}

// --- The row as plain values ---
function rowOf(i: Instruction, finishedMail?: { html: string; text: string }): Record<string, string> {
  const row: Record<string, string> = {
    instruction_id: i.id, kind: i.kind, send_date: i.sendDate, donor_id: i.donorId, donor_name: i.donorName, email: i.email, gift_key: i.giftKey, benefit: i.benefit,
    template_id: i.templateId, template_name: i.templateName, subject: i.subject, report_link: i.reportLink, from: i.fromProfile, reply_to: i.replyToProfile, status: i.status,
  };
  for (const id of mergeColumns()) row[id] = i.mergeValues[id] ?? "";
  for (const c of CONDITIONS) row[`if_${c.id}`] = i.flags[c.id] === true ? "yes" : "no";
  if (finishedMail) { row["html"] = finishedMail.html; row["plain_text"] = finishedMail.text; }
  return row;
}

// --- The file ---
export function exportFile(a: ExportInput): Exported {
  const problems: string[] = [];
  const rows = a.rows.map((i) => {
    if (a.mode === "fields") return rowOf(i);
    const f = finished(i, a.library, a.extras ?? []);
    if (f.problem) problems.push(f.problem);
    return rowOf(i, f);
  });
  const open = a.rows.filter((i) => !/^https:\/\//.test(i.reportLink)).length;
  if (open > 0) problems.push(`${open} report link${open === 1 ? " is" : "s are"} not complete, because the report page address is not set. Set it under Where the links point, then build again.`);
  const stamp = a.at.slice(0, 10);
  const name = `outcomes-communications-${stamp}-${a.mode === "ready" ? "ready" : "fields"}`;
  if (a.format === "json") {
    const instructions = a.rows.map((i, n) => ({ ...Object.fromEntries(BASE_COLUMNS.map((c) => [c, rows[n]?.[c] ?? ""])), merge: i.mergeValues, flags: i.flags, ...(a.mode === "ready" ? { html: rows[n]?.["html"] ?? "", plain_text: rows[n]?.["plain_text"] ?? "" } : {}) }));
    return { content: JSON.stringify({ generated: a.at, mode: a.mode, count: rows.length, instructions }, null, 2), filename: `${name}.json`, mime: "application/json", problems };
  }
  const cols = columnsFor(a.mode);
  const body = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c] ?? "")).join(","))].join("\r\n");
  return { content: `﻿${body}\r\n`, filename: `${name}.csv`, mime: "text/csv;charset=utf-8", problems };
}

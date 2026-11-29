/**
 * validate.ts
 *
 * What it does: checks a template before it is saved (DECISIONS 350) and gives back the clean HTML to keep. It reports what is wrong in plain words, as errors that refuse the save and warnings that do not.
 * Who calls it: the server on every template save (so a request cannot get round it), the Templates page for the list under the preview, and the tests. Depends on: fields.ts, parse.ts, sanitise.ts. Pure.
 * Data flow: a template (name, kind, subject, html) and the beneficiary details switched on for the report in; the messages, the clean HTML and whether it may be saved out.
 *
 * Rules:
 * - Rule: an error refuses the save: no name or subject, a field OUTCOMES does not know, a section never closed, a kind that is not report, reminder or feedback, or HTML over 200 KB.
 * - Rule: a warning does not refuse: anything the cleaner took out, and a report or feedback template with no {{report_link}}, since then the donor cannot open the full report.
 * - Rule: the subject may use fields but not sections, because it is one line of plain text.
 * - Rule: what is saved is always the cleaned HTML, so a pasted script never reaches the store.
 */

import { catalogue, type ReportField } from "./fields.js";
import { fieldsUsed, hasSection, parseTemplate, type Known } from "./parse.js";
import { sanitiseHtml } from "./sanitise.js";

export type Kind = "report" | "reminder" | "feedback";
export const KINDS: { id: Kind; label: string }[] = [{ id: "report", label: "Progress report" }, { id: "reminder", label: "Payment reminder" }, { id: "feedback", label: "Feedback request" }];
export const MAX_HTML_BYTES = 200 * 1024;
export const MAX_SUBJECT = 150;
export interface Message { level: "error" | "warning"; text: string }
export interface Draft { name: string; kind: string; subject: string; html: string }
export interface Checked { messages: Message[]; html: string; ok: boolean }

export function knownOf(extras: ReportField[]): Known {
  const c = catalogue(extras);
  return { fields: new Set(c.fields.map((f) => f.id)), conditions: new Set(c.conditions.map((x) => x.id)) };
}
const bytes = (s: string): number => new TextEncoder().encode(s).length;

export function validateTemplate(d: Draft, extras: ReportField[] = []): Checked {
  const known = knownOf(extras);
  const messages: Message[] = [];
  const err = (text: string): void => void messages.push({ level: "error", text });
  const warn = (text: string): void => void messages.push({ level: "warning", text });
  if (d.name.trim() === "") err("Give the template a name.");
  else if (d.name.trim().length > 80) err("The name is too long: 80 characters at most.");
  if (!KINDS.some((k) => k.id === d.kind)) err("Choose what the template is for: a report, a reminder or a feedback request.");
  if (d.subject.trim() === "") err("Give the email a subject.");
  else if (d.subject.length > MAX_SUBJECT) err(`The subject is too long: ${MAX_SUBJECT} characters at most.`);
  const subject = parseTemplate(d.subject, known);
  for (const p of subject.problems) err(`Subject: ${p.text}`);
  if (hasSection(subject.nodes)) err("The subject can use fields but not sections, because it is one line of plain text.");
  if (d.html.trim() === "") err("Paste the HTML of the email.");
  if (bytes(d.html) > MAX_HTML_BYTES) { err(`The HTML is too big: ${Math.round(MAX_HTML_BYTES / 1024)} KB at most. Remove large images or inline styles you do not need.`); return { messages, html: "", ok: false }; }
  const clean = sanitiseHtml(d.html);
  for (const r of clean.removed) warn(r);
  const body = parseTemplate(clean.html, known);
  for (const p of body.problems) err(p.text);
  if ((d.kind === "report" || d.kind === "feedback") && !fieldsUsed(body.nodes).includes("report_link") && d.html.trim() !== "") warn("There is no {{report_link}}, so the donor has no way to open the full report.");
  return { messages, html: clean.html, ok: !messages.some((m) => m.level === "error") };
}

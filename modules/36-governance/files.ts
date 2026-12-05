/**
 * files.ts
 *
 * What it does: the due diligence library (DECISIONS 515): one file for each organisation this one deals with (a partner, a funder, or another). A file holds what was received from them, the screening and bank check, the same scored assessment an organisation does on itself, and the decision with its conditions and the day it runs out.
 * Who calls it: actions.ts (the requests gov-file-*) and the screens. Depends on: forms.ts, templates.ts, assessment.ts. Pure.
 * Data flow: the files and what a reviewer typed in; the new files out, and for each its standing today.
 *
 * Rules:
 * - Rule: one file for each partner or funder. Opening one that exists opens the same file.
 * - Rule: a decision needs the whole assessment answered. Approving needs the screening result and the bank check recorded, a clear or resolved screening, and a tier better than "at risk". A positive screening match can only be declined.
 * - Rule: a decision runs out after the months the reviewer set (12 if none, 24 at most). After that the file is "lapsed" and must be reviewed again.
 * - Rule: any change to the file after a decision takes the decision away, so a decision always stands on the file as it reads.
 * - Rule: a file is never removed once it has carried a decision. It is the record of why a relationship was entered.
 */

import { assess, type Assessed } from "./assessment.js";
import { addDaysTo, addMonthsTo, cleanForm, emptyForm, num } from "./forms.js";
import { DUE_FILE } from "./templates.js";
import type { Decision, DueFile, Stamp, SubjectKind } from "./types.js";

export const DEFAULT_MONTHS = 12, MOST_MONTHS = 24, DUE_SOON_DAYS = 60;
export const DECISION_WORDS: Record<Decision, string> = { approved: "Approved", conditional: "Approved with conditions", declined: "Declined" };
export const isKind = (v: unknown): v is SubjectKind => v === "partner" || v === "funder" || v === "other";

export function openFile(files: DueFile[], n: number, kind: SubjectKind, refId: string, name: string, who: Stamp): { files: DueFile[]; id: string; made: boolean } | { error: string } {
  const clean = name.trim().slice(0, 200);
  if (clean === "") return { error: "Give the organisation's name." };
  const was = files.find((x) => (refId !== "" ? x.kind === kind && x.refId === refId : x.kind === "other" && x.name.toLowerCase() === clean.toLowerCase()));
  if (was) return { files, id: was.id, made: false };
  const file: DueFile = { id: `dd${n}`, kind, refId, name: clean, form: emptyForm(), answers: {}, opened: who };
  return { files: [...files, file], id: file.id, made: true };
}

// A change to the file: its form, or one answer. The decision, if any, no longer stands.
export function changeFile(x: DueFile, change: Partial<Pick<DueFile, "form" | "answers">>, who: Stamp): DueFile {
  const { decision: _gone, ...rest } = x;
  return { ...rest, ...change, changed: who };
}
export function saveFile(x: DueFile, sent: unknown, who: Stamp): { value: DueFile } | { error: string } {
  const r = cleanForm(DUE_FILE, x.form, sent);
  return "error" in r ? r : { value: changeFile(x, { form: r.value }, who) };
}

export function decideFile(x: DueFile, result: unknown, who: Stamp): { value: DueFile } | { error: string } {
  if (result !== "approved" && result !== "conditional" && result !== "declined") return { error: "Choose approved, approved with conditions, or declined." };
  const a = assess(x.answers);
  if (!a.complete) return { error: `Answer the whole assessment first: ${a.total - a.answered} question${a.total - a.answered === 1 ? " is" : "s are"} left.` };
  const v = x.form.values;
  if (result !== "declined") {
    if ((v["scr.result"] ?? "") === "") return { error: "Record the result of the screening first." };
    if (v["scr.result"] === "Positive match" || v["scr.result"] === "Possible match, open") return { error: "The screening shows a match that is not resolved. It can only be declined, or resolved first." };
    if ((v["bank.verified"] ?? "") === "") return { error: "Record that the bank account was verified first." };
    if (a.tier === 4) return { error: "The assessment rates governance as at risk. It can only be declined, or the urgent gaps closed and the assessment answered again." };
    if (result === "conditional" && (v["conditions"] ?? "") === "") return { error: "Write the conditions first." };
  }
  const months = Math.min(MOST_MONTHS, Math.max(1, Math.round(num(x.form, "validMonths")) || DEFAULT_MONTHS));
  return { value: { ...x, decision: { result, by: who.by, at: who.at, until: addMonthsTo(who.at, months) } } };
}

// --- Standing today ---
export type FileStanding = "open" | "current" | "due" | "lapsed" | "declined";
export const FILE_WORDS: Record<FileStanding, string> = { open: "In review", current: "Current", due: "Due for renewal", lapsed: "Lapsed", declined: "Declined" };
export function fileStanding(x: DueFile, today: string): FileStanding {
  if (!x.decision) return "open";
  if (x.decision.result === "declined") return "declined";
  return today > x.decision.until ? "lapsed" : addDaysTo(today, DUE_SOON_DAYS) >= x.decision.until ? "due" : "current";
}
// May work go ahead with this organisation today: a decision to approve that has not run out.
export const cleared = (x: DueFile | undefined, today: string): boolean => x !== undefined && ["current", "due"].includes(fileStanding(x, today));
export const fileFor = (files: DueFile[], kind: SubjectKind, refId: string): DueFile | undefined => files.find((x) => x.kind === kind && x.refId === refId);
export const assessedOf = (x: DueFile): Assessed => assess(x.answers);

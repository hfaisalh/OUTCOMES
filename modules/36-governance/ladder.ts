/**
 * ladder.ts
 *
 * What it does: where one relationship stands on the ladder agreed in DECISIONS 516: MoU, due diligence, then work under a funding agreement. It says what each rung reads today, what the next step is, and what is out of order (work under way with no MoU in force, or with due diligence that is not current).
 * Who calls it: app/governance/relations-page.ts, and the tests. Depends on: mous.ts and files.ts. Pure: one organisation's MoU, its due diligence file, how much work is under way with it and today in; the rungs, the next step and the warnings out.
 *
 * Rules:
 * - Rule: the order is MoU, then due diligence, then work. A rung is only a problem when a later one has been reached without it.
 * - Rule: work under way with no MoU in force, or with no current due diligence, is a warning, never a block: the work may have started before these records existed, and a person decides what to do.
 * - Rule: with no work under way, a missing rung is simply the next step.
 */

import { fileStanding, FILE_WORDS, type FileStanding } from "./files.js";
import { mouStanding, STANDING_WORDS, type MouStanding } from "./mous.js";
import type { DueFile, Mou } from "./types.js";

export interface Ladder {
  mou: MouStanding; mouWords: string;
  file: FileStanding | "none"; fileWords: string;
  work: number; // gifts or proposals under way with this organisation
  next: string; // the next step, in words, or "" when the ladder is complete
  warnings: string[];
  rung: 0 | 1 | 2 | 3; // how far it has got: nothing, MoU, due diligence, work
}

export function ladderOf(mou: Mou | undefined, file: DueFile | undefined, work: number, today: string): Ladder {
  const m = mouStanding(mou, today), f: FileStanding | "none" = file ? fileStanding(file, today) : "none";
  const mouOk = m === "current" || m === "due", fileOk = f === "current" || f === "due";
  const warnings: string[] = [];
  if (work > 0 && !mouOk) warnings.push(m === "expired" ? "Work is under way and the MoU has expired." : m === "ended" ? "Work is under way and the MoU was ended." : "Work is under way with no MoU in force.");
  if (work > 0 && !fileOk) warnings.push(f === "lapsed" ? "Work is under way and the due diligence has lapsed." : f === "declined" ? "Work is under way with an organisation whose due diligence was declined." : "Work is under way with no current due diligence.");
  if (m === "due") warnings.push("The MoU is due for renewal.");
  if (f === "due") warnings.push("The due diligence is due for renewal.");
  const next = !mouOk ? (m === "progress" ? "Finish and sign the MoU" : m === "none" ? "Start an MoU" : "Renew the MoU") : !fileOk ? (f === "open" ? "Complete the due diligence and decide" : f === "none" ? "Open a due diligence file" : f === "declined" ? "" : "Review the due diligence again") : "";
  return { mou: m, mouWords: STANDING_WORDS[m], file: f, fileWords: f === "none" ? "No file" : FILE_WORDS[f], work, next, warnings, rung: work > 0 ? 3 : fileOk && mouOk ? 2 : mouOk ? 1 : 0 };
}

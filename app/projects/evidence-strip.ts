/**
 * evidence-strip.ts
 *
 * What it does: draws the evidence checklist of a project above its reports (DECISIONS 534): one chip for each thing of the set, saying in words whether it is in, owed or not needed, with a press to change it.
 * Who calls it: app/projects/reports-tab.ts. Depends on: modules/42-evidence. Pure: values in, HTML out.
 * Data flow: the saved marks and the project id -> HTML. A press (data-evd) is handled in app/windows/project-report-events.ts.
 *
 * Rules:
 * - Rule: a state is always a word, never colour alone.
 * - Rule: a press moves a thing on: owed, then in, then not needed, then owed again.
 */

import { EVIDENCE_SET, evidenceOf, stateOf, type Evidence, type EvidenceState } from "../../modules/42-evidence/evidence";
import { esc } from "../shared/pages";

const WORD: Record<EvidenceState, string> = { in: "In", owed: "Owed", na: "Not needed" };
const TONE: Record<EvidenceState, string> = { in: "ready", owed: "review", na: "done" };
export const NEXT: Record<EvidenceState, EvidenceState> = { owed: "in", in: "na", na: "owed" };

// Rule (DECISIONS 540): where the project has a files folder of its own, the checklist offers it, because that is where the evidence is.
export function evidenceStrip(e: Evidence, projectId: string, folderLink?: string): string {
  const chips = EVIDENCE_SET.map((x) => { const s = stateOf(e, projectId, x.id), mark = e[projectId]?.[x.id];
    return `<button type="button" class="evd-chip" data-evd="${x.id}" data-next="${NEXT[s]}" title="${esc(mark ? `Marked by ${mark.by}. Press to change to ${WORD[NEXT[s]].toLowerCase()}.` : `Press when it is in.`)}"><span>${esc(x.label)}</span><span class="pill ${TONE[s]}">${WORD[s]}</span></button>`; }).join("");
  return `<section class="evd rp-noprint" aria-label="Evidence checklist"><div class="evd-head"><b>Evidence checklist</b><span class="muted">${esc(evidenceOf(e, projectId).words)}. Press a line to change it: owed, in, not needed.</span>${folderLink && /^https:\/\//i.test(folderLink) ? `<a class="evd-folder" href="${esc(folderLink)}" target="_blank" rel="noopener noreferrer">Open the files folder</a>` : ""}</div><div class="evd-chips">${chips}</div></section>`;
}

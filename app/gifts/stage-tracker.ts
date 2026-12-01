/**
 * stage-tracker.ts
 *
 * What it does: shows where a gift is in its journey as a line of steps: done, now and still to come (DECISIONS 404).
 * Who calls it: gift-detail.ts. Depends on: the stage names in modules/04b-commitments/stage.ts. Pure: a stage in, HTML out.
 *
 * Rules:
 * - Rule: the steps before the current one are shown as done. A gift with no stage (an excluded payment) has no tracker.
 * - Rule: never colour alone: a done step has a tick, the current one is named, and a screen reader hears which is which.
 */

import { STAGE_TITLES, type GiftStage, type StageResult } from "../../modules/04b-commitments/stage";
import { esc } from "../shared/pages";

export const STEPS = Object.keys(STAGE_TITLES) as GiftStage[];

export function stageTracker(r: StageResult): string {
  if (r.stage === null) return "";
  const now = STEPS.indexOf(r.stage);
  const items = STEPS.map((s, i) => {
    const state = i < now ? "done" : i === now ? "now" : "next";
    return `<li class="${state}"${state === "now" ? ' aria-current="step"' : ""}><i aria-hidden="true">${state === "done" ? "&#10003;" : ""}</i><span>${esc(STAGE_TITLES[s])}</span><em class="sr-only">${state === "done" ? "done" : state === "now" ? "where it is now" : "still to come"}</em></li>`;
  }).join("");
  return `<div class="track"><ol aria-label="Stage ${now + 1} of ${STEPS.length}">${items}</ol>${r.note ? `<p class="muted">${esc(r.note)}</p>` : ""}</div>`;
}

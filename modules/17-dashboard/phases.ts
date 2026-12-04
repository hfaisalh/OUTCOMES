/**
 * phases.ts
 *
 * What it does: the five phases a gift flows through on the river chart (DECISIONS 434): Gift, Benefit, Assigned, Delivered and Complete. It names the columns, says how each is drawn, and decides from a few facts about a gift where it stands in the last three.
 * Who calls it: app/dashboard/dashboard-data.ts (which gathers the facts of each gift) and app/dashboard/dashboard-page.ts (the headings), and the tests. Depends on: flow.ts (the shape of a column). Pure.
 * Data flow: the facts of one gift in; its place in Assigned, Delivered and Complete out.
 *
 * Rules:
 * - Rule: Gift is how it is paid (one payment, or recurring). Benefit is what it was turned into: the item it is to be delivered as.
 * - Rule: a gift is Assigned once a partner has been given it and has accepted. Until the partner answers it is "Waiting for the partner"; before that it is not in the column at all.
 * - Rule: a gift is Delivered when the partner's phases are all done and, where its workflow asks for a review, the organisation has approved it. Done but not yet approved is "Waiting for approval".
 * - Rule (DECISIONS 486): a gift's band stops at the column it has reached. A gift with no partner ends at Benefit; one accepted but not begun ends at its partner; one in delivery ends at In delivery. So the last columns show only what truly got there, and nothing is drawn for "not yet".
 * - Rule: a gift is Complete when a report has gone to the donor. A living sponsorship that carries on round after round is complete once its first report is sent.
 */

import { OTHER_BENEFITS, OTHER_PARTNERS, type FlowColumn } from "./flow.js";

export const RIVER_HEADS = ["Gift", "Benefit", "Assigned", "Delivered", "Complete"];
export const WAITING_PARTNER = "Waiting for the partner";
export const NOT_THERE = ""; // the gift has not reached this column: its band ends at the one before (DECISIONS 486)
export const DELIVERED_STEPS = ["In delivery", "Waiting for approval", "Delivered"];
export const COMPLETE_STEPS = ["Reported to the donor"];

// How each column is drawn: names (the largest kept, the rest folded), or steps in order, least done first.
export const RIVER_COLUMNS: FlowColumn[] = [
  {},
  { keep: 5, other: OTHER_BENEFITS },
  { keep: 5, other: OTHER_PARTNERS, quiet: [WAITING_PARTNER] },
  { steps: DELIVERED_STEPS },
  { steps: COMPLETE_STEPS },
];

// The facts of one gift the phases are decided from.
export interface GiftFacts {
  partner?: string | undefined; // the name of the partner it was given to, if any
  accepted: boolean; // the partner has accepted it
  started: boolean; // it is allocated, so delivery has begun
  phasesDone: boolean; // every phase of the partner's work is done
  needsReview: boolean; // its workflow asks the organisation to review
  reviewed: boolean; // the organisation has approved it
  reported: boolean; // a report has gone to the donor, in this round or an earlier one
}

// Where a gift stands in Assigned, Delivered and Complete.
export function phasesOf(g: GiftFacts): [string, string, string] {
  // Rule (DECISIONS 486): "" means the gift has not reached that column, so its band stops at the column before. Nothing is drawn for "not yet".
  const assigned = g.partner === undefined ? NOT_THERE : g.accepted ? g.partner : WAITING_PARTNER;
  const delivered = !g.started ? NOT_THERE : !g.phasesDone ? "In delivery" : g.needsReview && !g.reviewed ? "Waiting for approval" : "Delivered";
  return [assigned, delivered, g.reported ? "Reported to the donor" : NOT_THERE];
}

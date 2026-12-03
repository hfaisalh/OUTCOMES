/**
 * stage-sets.ts
 *
 * What it does: ready-made sets of outcome profile sections (a workflow's implementation stages) that a person can start a workflow from (DECISIONS 471).
 * Who calls it: the Workflows page (app/setup/workflows-page.ts and workflow-events.ts). Depends on: the workflow shapes in categories.ts. Pure.
 *
 * Rules:
 * - Rule: a set is a starting point. Once applied, every section can be renamed, moved, changed or removed like any other.
 * - Rule: a set is applied only to a workflow that has no sections yet. A workflow in use keeps its sections, since gifts already in progress are counted against them.
 * - Rule: the "evidence" set uses the words MWF's Salesforce uses for a delivery (Plate confirmed, Ordered, Evidence in, Evidence verified), so staff see the same words
 *   in both systems. Salesforce's other steps are not sections here because OUTCOMES already has them as its own steps: Registered and Allocated are the gift
 *   arriving and Allocation, and Report ready and Donor informed are Review and Report.
 */

import type { FrameworkTemplate, ImplStage } from "./categories.js";
import type { Edited } from "./workflows.js";

export interface StageSet { id: string; name: string; what: string; stages: ImplStage[] }

const s = (id: string, label: string, days: number, needs: string[], photo: boolean, canPause: boolean, tell: string): ImplStage => ({ id, label, days, needs, photo, canPause, tell });

export const STAGE_SETS: StageSet[] = [
  {
    id: "simple", name: "Simple delivery", what: "Three sections: details, in delivery, delivered. The set every starting workflow begins with.",
    stages: [
      s("basic-details", "Basic details", 7, [], false, true, "Your gift has been allocated to an outcome."),
      s("in-delivery", "In delivery", 30, ["Location", "Beneficiaries"], false, true, "Your gift is being delivered."),
      s("delivered", "Delivered", 14, [], true, false, "Your gift has been delivered. The report follows once it is approved."),
    ],
  },
  {
    id: "evidence", name: "Delivery with evidence", what: "Four sections, in the words Salesforce uses: plate confirmed, ordered, evidence in, evidence verified. For work a vendor builds, such as a pump or a house.",
    stages: [
      s("plate-confirmed", "Plate confirmed", 7, ["Plate name"], false, true, "The name for your plaque has been confirmed."),
      s("ordered", "Ordered", 7, ["Order reference"], false, true, "Your gift has been ordered with our partner."),
      s("evidence-in", "Evidence in", 45, ["Location", "GPS location"], true, true, "The work for your gift is finished and its evidence has arrived."),
      s("evidence-verified", "Evidence verified", 7, [], false, false, "The evidence for your gift has been checked. Your report follows."),
    ],
  },
];

/** Starts a workflow from a set. Refused when the workflow already has sections. */
export function applyStageSet(frameworks: FrameworkTemplate[], workflowId: string, setId: string): Edited {
  const f = frameworks.find((x) => x.id === workflowId);
  if (!f) return { error: "That workflow was not found." };
  const set = STAGE_SETS.find((x) => x.id === setId);
  if (!set) return { error: "That set was not found." };
  if ((f.stages ?? []).length > 0) return { error: "This workflow already has sections. A ready-made set is only for a workflow with none, so gifts in progress are not disturbed." };
  return { frameworks: frameworks.map((x) => (x.id === workflowId ? { ...x, stages: set.stages.map((k) => ({ ...k, needs: [...k.needs] })) } : x)) };
}

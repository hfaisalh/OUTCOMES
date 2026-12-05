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
 * - Rule (DECISIONS 532): the four field sets (a house, a water pump, a livelihood handover, a one-day distribution) use the stages a field projects team already
 *   tracks on its own sheets, and ask at each stage for the evidence that team already collects (photos, bills, a waybill, a handover letter). They are a first
 *   reading of those sheets: the team confirms or changes them, like any set.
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
  {
    id: "house", name: "A house, stage by stage", what: "Nine sections, as a building team tracks a house: survey, approval, foundation, walls, roof, plaster, plumbing and electrics, paint and finish, handover. A photo at each building stage.",
    stages: [
      s("survey", "Survey", 14, ["Location", "GPS location", "Family"], true, true, "The family and the site for your gift have been surveyed."),
      s("approval", "Approval", 14, ["Budget", "Vendor quotations"], false, true, "The plan and the budget for the house have been approved."),
      s("foundation", "Foundation", 21, [], true, true, "The foundation of the house has been laid."),
      s("walls", "Walls", 30, [], true, true, "The walls of the house are up."),
      s("roof", "Roof", 21, [], true, true, "The roof of the house is on."),
      s("plaster", "Plaster", 14, [], true, true, "The house has been plastered."),
      s("plumbing-electrics", "Plumbing and electrics", 14, [], true, true, "Water and electricity have been fitted in the house."),
      s("paint-finish", "Paint and finish", 14, ["Plate name"], true, true, "The house has been painted and finished."),
      s("handover", "Handover", 7, ["Handover letter", "Bills"], true, false, "The house has been handed over to the family. Your report follows."),
    ],
  },
  {
    id: "pump", name: "A water pump, from survey to handover", what: "Six sections: site survey, approval, drilling, installation, water test and plaque, handover. Asks for the GPS point, the depth and the plate name where a pumps team records them.",
    stages: [
      s("site-survey", "Site survey", 14, ["Village", "GPS location", "Existing water source", "Distance to water"], true, true, "The site for your pump has been surveyed."),
      s("approval", "Approval", 7, ["Pump type", "Plate name"], false, true, "The site and the name for your plaque have been approved."),
      s("drilling", "Drilling", 21, ["Depth"], true, true, "Drilling for your pump has been done."),
      s("installation", "Installation", 14, [], true, true, "Your pump has been installed."),
      s("water-test-plaque", "Water test and plaque", 7, ["Water test"], true, true, "The water has been tested and the plaque is in place."),
      s("handover", "Handover", 7, ["Bills"], true, false, "Your pump has been handed over to the community. Your report follows."),
    ],
  },
  {
    id: "livelihood", name: "A livelihood handover", what: "Five sections: application, assessment, approval, purchase, handover. For a cart, a sewing machine or tools given to one person or family. Repayments are finance and are not tracked here.",
    stages: [
      s("application", "Application", 14, ["Applicant", "Trade"], false, true, "An applicant has been put forward for your gift."),
      s("assessment", "Assessment", 14, ["Home visit"], true, true, "The applicant's need and plan have been assessed."),
      s("approval", "Approval", 7, ["Budget"], false, true, "The applicant has been approved."),
      s("purchase", "Purchase", 14, ["Bills"], true, true, "The equipment for your gift has been bought."),
      s("handover", "Handover", 7, ["Handover letter"], true, false, "The equipment has been handed over. Your report follows."),
    ],
  },
  {
    id: "distribution", name: "A one-day distribution", what: "Five sections: plan and list, stock dispatched, received at the place, distribution day, evidence in. For food packs, meals, winter packs or a medical camp at one place on one day.",
    stages: [
      s("plan-list", "Plan and beneficiary list", 7, ["Place", "Lead", "Beneficiary list"], false, true, "The place and the people for your gift have been chosen."),
      s("dispatched", "Stock dispatched", 5, ["Waybill", "Number dispatched"], false, true, "The packs for your gift are on their way."),
      s("received", "Received at the place", 3, ["Acknowledgement"], false, true, "The packs have arrived at the place."),
      s("distribution-day", "Distribution day", 2, ["Number reached"], true, true, "Your gift has been given out."),
      s("evidence-in", "Evidence in", 7, ["Photos", "Videos", "Bills"], true, false, "The photos and records of the day have arrived. Your report follows."),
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

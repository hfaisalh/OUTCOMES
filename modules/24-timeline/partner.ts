/**
 * partner.ts
 *
 * What it does: the History a partner sees on its own work order and its own beneficiary (DECISIONS 354). It is built from the partner's own slice only, so nothing outside that slice can appear in it, and with the partner audience, so no person is named, no donor detail, payment, report, feedback or message is shown and no event links to a staff screen.
 * Who calls it: the server's partner read (modules/00-platform/partner-handler.ts) and the tests. Depends on: the timeline builders (timeline.ts) and the type of the partner's slice (modules/13-partner-portal/scope.ts). Pure: a slice in, a timeline out.
 * Data flow: the slice and the thing asked about (a gift key or a beneficiary ID) in; a Timeline out, or undefined when the thing is not the partner's own.
 *
 * Rules:
 * - Rule: only a gift assigned to this partner, or a beneficiary this partner gave or serves, has a history for it. Anything else gives undefined, never an empty timeline that could be told apart from "not yours" (the server answers 404 for both).
 * - Rule: no change log is used. A partner is never given the log, so who took each step is not shown: the organisation's steps say "the organisation".
 */

import type { PartnerSlice } from "../13-partner-portal/scope.js";
import { timelineOfBeneficiary, timelineOfGift } from "./timeline.js";
import type { Timeline, TimelineState } from "./types.js";

export type PartnerHistoryKind = "gift" | "beneficiary";

// The state the timeline is built from: the partner's own slice, nothing more. There are no work orders (so no payment), no outbox and no change log.
export function partnerTimelineState(slice: PartnerSlice): TimelineState {
  const stepLabels: Record<string, string> = {};
  for (const g of Object.values(slice.gifts)) for (const p of g.phases) if (p.id) stepLabels[p.id] = p.label;
  return {
    workOrders: [],
    assignments: slice.assignments,
    confirmations: slice.confirmations,
    progress: slice.progress,
    allocations: slice.allocations,
    enrolments: slice.enrolments,
    beneficiaries: slice.beneficiaries.map((b) => ({ id: b.id, name: b.name, ...(b.registeredOn ? { registeredOn: b.registeredOn } : {}) })),
    partners: [{ id: slice.partner.id, name: slice.partner.name }],
    outbox: [],
    projectNames: Object.fromEntries(slice.giftProjects.map((g) => [g.id, g.name])),
    itemNames: slice.itemNames,
    stepLabels,
  };
}

export function partnerHistory(slice: PartnerSlice, kind: PartnerHistoryKind, id: string): Timeline | undefined {
  const s = partnerTimelineState(slice), me = slice.partner.id;
  if (kind === "gift") return slice.assignments.some((a) => a.key === id) ? timelineOfGift(s, id, "partner", me) : undefined;
  if (kind === "beneficiary") return slice.beneficiaries.some((b) => b.id === id) ? timelineOfBeneficiary(s, id, "partner", me) : undefined;
  return undefined;
}

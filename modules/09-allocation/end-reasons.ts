/**
 * end-reasons.ts
 *
 * What it does: says why an allocation ends (DECISIONS 186, 373): the words for each reason, which reasons let a plan have its previous child back, and the rule that ends a beneficiary allocation.
 * Who calls it: allocation.ts (syncAllocations), the history screens and the timeline. Depends on: runner.ts and the types of allocation.ts. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the allocation context and one active beneficiary allocation in; the reason it must end out, or undefined when it stays.
 */

import { runnerOf } from "../06-projects/runner.js";
import type { Beneficiary } from "../07-beneficiaries/beneficiaries.js";
import type { Enrolment } from "../07-beneficiaries/enrolments.js";
import type { Allocation, AllocationContext } from "./allocation.js";

// --- The reasons ---
// The first three are the plan's own status in the CRM.
export type EndReason = "paused" | "cancelled" | "completed" | "beneficiary-left" | "partner-changed" | "unassigned" | "released" | "moved" | "taken-back";
export const END_LABEL: Record<EndReason, string> = { paused: "The plan was paused", cancelled: "The plan was cancelled", completed: "The plan was completed", "beneficiary-left": "The beneficiary left", "partner-changed": "The place is no longer run by the gift's partner", unassigned: "The gift's assignment to a partner was withdrawn", released: "The gift is no longer in scope", moved: "A person moved it to another beneficiary", "taken-back": "A person took it back" };
export const RESUMABLE: EndReason[] = ["paused", "cancelled", "completed", "released"]; // a plan that ended for one of these and runs again is offered its previous child

// --- The rule ---
export function whyEnded(ctx: AllocationContext, p: Allocation, assigned: Set<string>, enrolled: Map<string, Enrolment>, byId: Map<string, Beneficiary>): EndReason | undefined {
  if (!ctx.live.has(p.key)) return ctx.parkedBy[p.key] ?? "released";
  if (!assigned.has(p.key)) return "unassigned";
  const e = enrolled.get(p.enrolmentId);
  const b = e ? byId.get(e.beneficiaryId) : undefined;
  if (!e || e.status !== "active" || !b || b.status !== "active" || (b.kind === "person" && b.eligibility !== "ready")) return "beneficiary-left";
  // Rule (DECISIONS 373): the gift moved to another partner, or the place did, so the child is no longer this gift's to support.
  const runner = runnerOf(ctx.giftProjects.find((g) => g.id === e.giftProjectId), e.clusterId, b.partnerId);
  return ctx.assignments.find((x) => x.key === p.key)?.partnerId === runner ? undefined : "partner-changed";
}

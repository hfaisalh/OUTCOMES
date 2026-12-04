/**
 * gift-allocation.ts
 *
 * What it does: where gifts are allocated, worked out once for the list and the window. Rule (DECISIONS 141, 232): the stage of a gift's workflow it is in now, shown as a pill with the reason in its tooltip.
 * Who calls it: app/gifts/gifts-page.ts, gift-data.ts and gift-detail.ts.
 * Depends on: app/allocation/progress-page.ts and the rules in modules/04b-commitments, 08-assignment and 09-allocation.
 */

import { standingsOf } from "../allocation/progress-page";
import { type GiftStanding } from "../../modules/12-progress/context";
import { giftKeyOfAllocationKey } from "../../modules/07-beneficiaries/implementation";
import { batchSizeOf, labelBatches } from "../../modules/08-assignment/batches";
import { allocatable } from "../../modules/04b-commitments/commitments";
import { type GiftRow } from "../../modules/04b-commitments/gifts";
import { giftStage, STAGE_TITLES, type StageResult } from "../../modules/04b-commitments/stage";
import { perPeriodRule, takesCapacity } from "../../modules/05-outcomes/outcomes";
import { esc, type View } from "../shared/pages";

// The key a gift's allocations are kept under: "sub:" and the subscription id for a recurring gift, the line id for a one-off payment (DECISIONS 173).
export const giftAllocationKey = (g: GiftRow): string => (g.kind === "recurring" ? `sub:${g.key}` : g.kind === "one_off" ? g.payments[0]?.key ?? "" : "");

// Everything about where gifts are allocated, worked out once for the list and for the window.
// Rule (DECISIONS 141): the stage of a gift's workflow it is in now, shown as a small pill with the reason in its tooltip. Excluded payments have none.
// Rule (DECISIONS 232): a allocated gift moves on through the partner's phases, then Reviewed, Reported, Completed and Feedback, as a person takes the steps on the Progress page.
// The standings are worked out once for each View, since the list asks for every row.
const standingCache = new WeakMap<View, Map<string, GiftStanding>>();
export function standingFor(v: View, g: GiftRow): GiftStanding | undefined {
  let m = standingCache.get(v);
  if (!m) { m = new Map(standingsOf(v).map((x) => [giftKeyOfAllocationKey(x.key), x])); standingCache.set(v, m); }
  return m.get(g.key);
}
export function stageFor(v: View, g: GiftRow, a: { state: "allocated" | "waiting" | "manual" | "none" | "n/a"; who: string; partner: string }): StageResult {
  const fw = (v.frameworks ?? []).find((f) => f.id === g.frameworkId);
  const r = giftStage({ kind: g.kind, hasWorkflow: g.frameworkId !== "" && !g.unrouted, holdUntilPaid: fw?.instalment === "share_of_whole", planStatus: g.planStatus, paid: g.paid, planned: g.planned, allocation: a.state, assignedTo: a.state === "waiting" ? a.partner : "", where: a.state === "allocated" ? `${a.who} at ${a.partner}` : "" });
  if (r.stage !== "allocation") return r;
  const st = standingFor(v, g);
  if (!st?.allocated) return r;
  if (st.stage !== "allocation") return { stage: st.stage, note: st.next ? `Next: ${st.next.label}` : "Every step taken" };
  return { stage: "allocation", note: st.next ? `${r.note}. Next: ${st.next.label}` : r.note };
}
export const stagePill = (r: StageResult): string => (r.stage === null ? "" : `<span class="pill stage st-${r.stage}" title="${esc(r.note || STAGE_TITLES[r.stage])}">${esc(STAGE_TITLES[r.stage])}</span>`);

export function allocationContext(v: View) {
  const fws = v.frameworks ?? [];
  const today = v.today ?? "2026-01-01";
  // The gifts that take a beneficiary place now. Every gift needs allocation, but only these can be allocated to a beneficiary yet (sponsorships first, other kinds later).
  const keys = new Set(allocatable(v.workOrders, perPeriodRule(fws), today).filter((c) => takesCapacity(c, fws)).map((x) => x.subscriptionId));
  const outcomeById = new Map((v.outcomes ?? []).map((o) => [o.id, o]));
  const allocationOf = new Map((v.outcomeAllocations ?? []).map((a) => [a.commitmentKey, a]));
  const partnerName = (id: string | undefined) => (v.projects ?? []).find((p) => p.id === id)?.name ?? "";
  // Where a gift is allocated: the beneficiary and its partner, or why it is not.
  // Rule (DECISIONS 113): a gift marked manual (a custom amount, or marked by a person) is not waiting for the system. A person allocates it.
  const waits = (g: GiftRow, why: string) => (g.manual !== "" ? { state: "manual" as const, who: "", partner: "", parts: null, why: g.manual } : { state: "waiting" as const, who: "", partner: "", parts: null, why });
  // Rule (DECISIONS 176): where a gift stands now is read from Assignment and Allocation first. A recurring gift is kept under "sub:" and its subscription id, a one-off under its line id.
  const assigned = new Map(labelBatches(v.assignments?.records ?? [], (id) => batchSizeOf((v.projects ?? []).find((p) => p.id === id))).map((a) => [a.key, a])); // batches: an older assignment is labelled oldest first (DECISIONS 203)
  const allocated = new Map((v.allocations?.records ?? []).filter((p) => p.to === undefined).map((p) => [p.key, p])); // only an allocation that still holds its place (DECISIONS 186)
  const enrolled = new Map((v.enrolments?.records ?? []).map((e) => [e.id, e]));
  const personName = (id: string): string => (v.beneficiaries?.records ?? []).find((b) => b.id === id)?.name ?? id;
  const newKey = giftAllocationKey;
  return (g: GiftRow): { state: "allocated" | "waiting" | "manual" | "none" | "n/a"; who: string; partner: string; parts: number | null; why: string; ref?: string; allocRef?: string; batch?: number } => {
    // A paused, cancelled or completed plan holds no place and is shown by the older rule (parked, or needing none) (DECISIONS 185).
    const nk = ["paused", "cancelled", "completed"].includes(g.planStatus) ? "" : newKey(g);
    const asg = nk !== "" ? assigned.get(nk) : undefined;
    const alc = nk !== "" ? allocated.get(nk) : undefined;
    // An allocation whose place no longer exists (the child was removed) is not an allocation: the gift is assigned and waiting for a place again.
    if (asg && alc && (alc.kind === "outcome" || enrolled.has(alc.enrolmentId))) return { state: "allocated", who: alc.kind === "outcome" ? alc.outcomeRef + ((v.allocations?.stock ?? []).find((s) => s.id === alc.stockId)?.name ? ` \u00B7 ${(v.allocations?.stock ?? []).find((s) => s.id === alc.stockId)?.name}` : "") : personName(enrolled.get(alc.enrolmentId)?.beneficiaryId ?? ""), partner: partnerName(asg.partnerId) || "No partner", parts: null, why: "", ...(asg.batch !== undefined ? { batch: asg.batch } : {}) };
    if (asg) return { state: "waiting", who: "", partner: partnerName(asg.partnerId) || "A partner", parts: null, why: `Assigned to ${partnerName(asg.partnerId) || "a partner"}, waiting for a beneficiary to fund`, ...(asg.batch !== undefined ? { batch: asg.batch } : {}) };
    if (g.allocationKey === "") return { state: "n/a", who: "", partner: "", parts: null, why: "" };
    if (keys.has(g.allocationKey)) {
      const a = allocationOf.get(g.allocationKey);
      const o = a ? outcomeById.get(a.outcomeId) : undefined;
      return o ? { state: "allocated", who: o.name, partner: partnerName(o.projectId) || "No partner", parts: a && a.parts !== g.parts ? a.parts : null, why: "", ref: o.ref ?? "", allocRef: a?.ref ?? "" } : waits(g, g.planStatus === "paused" ? "Plan paused, parked until payments resume" : "");
    }
    // Rule (DECISIONS 98): every gift needs an allocation. One that cannot be allocated yet is waiting, with the reason, except a cancelled plan, which needs none.
    // Rule (DECISIONS 102): a paused plan stays parked and says so. A cancelled one is parked as cancelled, and can be excluded manually until the donor pays again.
    if (g.planStatus === "paused") return waits(g, "Plan paused, parked until payments resume");
    if (g.planStatus === "cancelled") return { state: "none", who: "", partner: "", parts: null, why: "Plan cancelled, parked. Exclude it manually if it is not coming back" };
    if (g.planStatus === "completed") return { state: "none", who: "", partner: "", parts: null, why: "Plan completed. It funds no beneficiary" };
    return waits(g, g.frameworkId === "" ? "It needs a workflow first" : "Not assigned to a partner yet. Assignment hands it to one, then Allocate gives it a beneficiary or an outcome");
  };
}

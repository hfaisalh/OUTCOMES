/**
 * release.ts
 *
 * What it does: the release protocol (DECISIONS 414). When a payment (or the approval, or a person) touches a proposal, the tranche it pays for releases its work orders. The work orders are made the way an import makes them,
 * so each item goes to its own workflow exactly as a public gift of that item would. The proposal adds nothing to the workflows.
 * Who calls it: actions.ts (which hands the lines to the import's planWorkOrders), and the tests. Depends on: types.ts, proposals.ts and the feed line type. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a tranche releases once. It needs its version approved, and, when it waits for a payment, a payment matched to it (a person may release it by hand).
 * - Rule: a transactional line releases one work order per tranche with the units the terms give.
 * - Rule: a living line is a recurring plan whose payments are the tranches. Its first tranche makes the plan (one work order holding every beneficiary); each later tranche is the next payment of the SAME plan
 *   (so no new assignment and no new batch); the months it pays for move the plan's paid count and next due date on, so the plan is behind only when paid months run out. The loop of complete and report runs while tranches keep coming, as when a donor's payments stop.
 * - Rule: every work order made carries the proposal, the line and the release, and the partner chosen for the line, so Assignment offers that partner and batches it with the same release only.
 * - Rule: the funder is the supporter of every work order, as an organisation. Who paid stays on the payment.
 */

import type { FeedLine } from "../01c-crm-connector/feed.js";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { isApproved, proposalOf, put, releasedOf } from "./proposals.js";
import type { Done, Proposal, ProposalLine, Proposals, Tranche } from "./types.js";

// What a work order made by a proposal carries besides the feed line (DECISIONS 414).
export type ProposalTag = NonNullable<WorkOrder["proposal"]>;
export interface Release { proposals: Proposals; lines: FeedLine[]; extras: Record<string, Partial<WorkOrder>>; text: string }

const addMonths = (day: string, n: number): string => { const d = new Date(`${day}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
export const planIdOf = (p: Proposal, l: ProposalLine): string => `${p.id}-${l.id}`;

// --- One feed line ---
// Rule: a living line's months run from the day its first tranche was released. Its next due date is that day plus every month paid so far, so it is "behind" only when the paid months run out.
function firstDayOf(p: Proposal, l: ProposalLine, day: string): string {
  const days = p.tranches.filter((t) => t.releasedAt && t.releases.some((r) => r.lineId === l.id)).map((t) => p.payments.find((x) => x.trancheId === t.id)?.date ?? (t.releasedAt as string).slice(0, 10));
  return days.sort()[0] ?? day;
}

function feedLine(p: Proposal, funderName: string, l: ProposalLine, t: Tranche, qty: number, day: string, monthsBefore: number): FeedLine {
  const living = l.kind === "living";
  return {
    row: 0, lineId: `${p.id}-${l.id}-${t.id}`, transactionRef: p.id, paidDate: day, supporterId: p.funderId, supporterName: funderName, group: "", supporterKind: "organisation", credits: [],
    channel: "Proposal", merchant: "", method: "", itemId: l.itemId, itemName: l.itemName, amount: l.price,
    lineTotal: Math.round((living ? l.qty * qty : qty) * l.price * 100) / 100, currency: p.currency,
    quantity: living ? l.qty : qty, bundleQty: 1, customAmount: false, cause: "", site: "", tribute: "", projectName: "", periodCount: 0, intention: "",
    subscriptionId: living ? planIdOf(p, l) : "", instalmentNumber: living ? String(monthsBefore + 1) : "",
    prior: null, carriedOver: false, heldByRep: false, repName: "", planStatus: living ? "active" : "", planNextDue: living ? addMonths(firstDayOf(p, l, day), monthsBefore + qty) : "", planPaid: living ? monthsBefore + qty : null,
    instalmentCount: living ? String(l.months ?? "") : "", needsFeedback: true, legacyUpload: false, orderNo: p.id, source: "proposal",
  };
}

// --- Release a tranche ---
export function releaseTranche(ps: Proposals, id: string, trancheId: string, day: string, by: string, at: string, byHand = false): Done<Release> {
  const p = proposalOf(ps, id);
  const t = p?.tranches.find((x) => x.id === trancheId);
  if (!p || !t) return { error: "That payment term was not found." };
  if (t.releasedAt) return { error: `${t.label} was already released.` };
  if (!isApproved(p, t)) return { error: "The funder has not approved these terms yet." };
  if (t.trigger === "payment" && !byHand && !p.payments.some((x) => x.trancheId === t.id)) return { error: `${t.label} waits for its payment.` };
  const funderName = ps.funders.find((f) => f.id === p.funderId)?.name ?? p.funderId;
  const lines: FeedLine[] = [];
  const extras: Record<string, Partial<WorkOrder>> = {};
  for (const r of t.releases) {
    const l = p.lines.find((x) => x.id === r.lineId);
    if (!l || l.closed || !isApproved(p, l)) continue; // a closed or unapproved line releases nothing more
    const fl = feedLine(p, funderName, l, t, r.qty, day, l.kind === "living" ? releasedOf(p, l.id) : 0);
    lines.push(fl);
    const tag: ProposalTag = { id: p.id, line: l.id, release: t.id, ...(l.partnerId ? { partnerId: l.partnerId } : {}) };
    // Rule: every beneficiary of a living line is a unit of each tranche; the months it pays for are in the plan's paid count and next due date, never in "covers" (which is a late payment filling earlier months).
    extras[fl.lineId] = { proposal: tag };
  }
  if (lines.length === 0) return { error: `Nothing is left for ${t.label} to release: its lines are closed.` };
  const text = `${t.label} released: ${lines.map((x) => `${x.subscriptionId ? `${x.quantity} × ${x.itemName}, months ${x.instalmentNumber} to ${x.planPaid}` : `${x.quantity} × ${x.itemName}`}`).join(", ")}.`;
  const next = { ...p, tranches: p.tranches.map((x) => (x.id === t.id ? { ...x, releasedAt: at } : x)), log: [...p.log, { at, by, text }] };
  return { value: { proposals: put(ps, next), lines, extras, text } };
}

// Puts the proposal's own facts on the work orders the import made from the released lines.
export const withExtras = (made: WorkOrder[], extras: Record<string, Partial<WorkOrder>>): WorkOrder[] => made.map((w) => (extras[w.key] ? { ...w, ...extras[w.key] } : w));

// --- What releases on its own ---
// Rule: tranches that start on approval release once their version is approved; payment tranches release once their payment is matched. In order.
export const dueToRelease = (p: Proposal): Tranche[] => p.tranches.filter((t) => !t.releasedAt && isApproved(p, t) && (t.trigger === "approval" || (t.trigger === "payment" && p.payments.some((x) => x.trancheId === t.id))));

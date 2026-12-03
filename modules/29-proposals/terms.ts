/**
 * terms.ts
 *
 * What it does: the payment terms of a proposal (DECISIONS 414): its tranches (what each payment is expected to be, what must happen first, and what it releases), the payments received, and which proposal a payment belongs to.
 * Who calls it: actions.ts, release.ts and the tests. Depends on: types.ts, proposals.ts and funders.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: what a tranche releases is set in the terms (so many units of a line, or so many months of a living line), never worked out from the money. A part payment never buys half a house.
 * - Rule: a line cannot be released beyond its quantity (units), or a living line beyond its months, across all tranches.
 * - Rule: terms are part of a version, like lines: a tranche is added in a draft and counts once that version is approved. A released tranche never changes.
 * - Rule: a payment is matched to the next tranche waiting for a payment, oldest first. An amount that differs from what was expected is still matched, and said.
 * - Rule: a payment is matched to a proposal by its id when it carries one; otherwise by the funder (its name or one of its contacts) and the amount of the next tranche due. Unsure: a person chooses.
 * - Money is for reference only: OUTCOMES never moves it. Payments are in the proposal currency.
 */

import { funderOfPayer } from "./funders.js";
import { isApproved, proposalOf, put, withChange } from "./proposals.js";
import type { Done, Payment, Proposal, Proposals, Tranche, TrancheRelease, Trigger } from "./types.js";

const clean = (s: unknown, max = 120): string => String(s ?? "").trim().slice(0, max);
const money = (n: unknown): number => Math.round(Number(n) * 100) / 100;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// --- How much of a line the terms already release ---
export const plannedOf = (p: Proposal, lineId: string, except = ""): number => p.tranches.filter((t) => t.id !== except).flatMap((t) => t.releases).filter((r) => r.lineId === lineId).reduce((n, r) => n + r.qty, 0);
const capOf = (p: Proposal, lineId: string): number => { const l = p.lines.find((x) => x.id === lineId); return !l ? 0 : l.kind === "living" ? (l.months ?? 0) : l.qty; };

// --- Tranches ---
export function addTranche(ps: Proposals, id: string, input: { label: unknown; amount: unknown; trigger: unknown; milestone?: unknown; releases: unknown }, by: string, at: string): Done<{ proposals: Proposals; trancheId: string }> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const trigger: Trigger = input.trigger === "approval" || input.trigger === "manual" ? input.trigger : "payment";
  const amount = money(input.amount);
  if (trigger === "payment" && !(amount > 0)) return { error: "Give the amount this payment is expected to be." };
  const releases: TrancheRelease[] = (Array.isArray(input.releases) ? input.releases : []).map((r: { lineId?: unknown; qty?: unknown }) => ({ lineId: clean(r.lineId), qty: Math.round(Number(r.qty)) })).filter((r) => r.qty > 0);
  if (releases.length === 0) return { error: "Say what this payment releases: at least one line with a quantity." };
  for (const r of releases) {
    const l = p.lines.find((x) => x.id === r.lineId);
    if (!l || l.closed) return { error: "A line in these terms is not in the proposal, or is closed." };
    const left = capOf(p, l.id) - plannedOf(p, l.id);
    if (r.qty > left) return { error: `${l.itemName} has only ${left} ${l.kind === "living" ? "months" : "units"} left to release.` };
  }
  const label = clean(input.label) || `Payment ${p.tranches.length + 1}`;
  const r = withChange(p, by, at, `Payment term ${label}: ${trigger === "payment" ? `${amount} ${p.currency}` : trigger === "approval" ? "starts on approval" : "released by the organisation"}, releases ${releases.map((x) => `${x.qty} ${p.lines.find((l) => l.id === x.lineId)?.kind === "living" ? "months of" : "×"} ${p.lines.find((l) => l.id === x.lineId)?.itemName}`).join(", ")}.`);
  if ("error" in r) return r;
  const trancheId = `T${p.tranches.length + 1}`;
  const t: Tranche = { id: trancheId, label, amount: trigger === "payment" ? amount : money(input.amount) || 0, trigger, milestone: clean(input.milestone, 200), releases, version: r.version };
  return { value: { proposals: put(ps, { ...r.proposal, tranches: [...r.proposal.tranches, t] }), trancheId } };
}

// Rule: a tranche may be taken out only while its version is a draft and nothing was released by it.
export function removeTranche(ps: Proposals, id: string, trancheId: string, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  const t = p?.tranches.find((x) => x.id === trancheId);
  if (!p || !t) return { error: "That payment term was not found." };
  if (t.releasedAt || isApproved(p, t)) return { error: "This payment term is approved. Agree a new one in an amendment instead." };
  const r = withChange(p, by, at, `Take out payment term ${t.label}.`);
  if ("error" in r) return r;
  return { value: put(ps, { ...r.proposal, tranches: r.proposal.tranches.filter((x) => x.id !== trancheId) }) };
}

export function markMilestone(ps: Proposals, id: string, trancheId: string, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  const t = p?.tranches.find((x) => x.id === trancheId);
  if (!p || !t) return { error: "That payment term was not found." };
  if (t.milestone === "") return { error: "This payment term has no milestone." };
  if (t.milestoneMet) return { error: "Already marked as met." };
  return { value: put(ps, { ...p, tranches: p.tranches.map((x) => (x.id === trancheId ? { ...x, milestoneMet: { at, by } } : x)), log: [...p.log, { at, by, text: `Milestone met for ${t.label}: ${t.milestone}. The payment can be asked for.` }] }) };
}

// --- Which tranche a payment pays ---
// Rule: the next approved tranche that waits for a payment and has none yet, in order.
export const nextForPayment = (p: Proposal): Tranche | undefined => p.tranches.find((t) => t.trigger === "payment" && !t.releasedAt && isApproved(p, t) && !p.payments.some((x) => x.trancheId === t.id));

export function recordPayment(ps: Proposals, id: string, input: { date: unknown; amount: unknown; ref?: unknown; source?: unknown; giftKey?: unknown }, by: string, at: string): Done<{ proposals: Proposals; payment: Payment; tranche?: Tranche; note: string }> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  if (p.closeOut) return { error: "This proposal is closed." };
  const date = clean(input.date, 10), amount = money(input.amount);
  if (!DAY.test(date)) return { error: "Choose the date the payment arrived." };
  if (!(amount > 0)) return { error: "Give the amount received." };
  const giftKey = clean(input.giftKey, 80);
  if (giftKey && ps.records.some((x) => x.payments.some((y) => y.giftKey === giftKey))) return { error: "That gift is already counted as a payment." };
  const t = nextForPayment(p);
  const payment: Payment = { id: `PAY${p.payments.length + 1}`, date, amount, currency: p.currency, ref: clean(input.ref, 80), source: input.source === "upload" || input.source === "crm" ? input.source : "manual", ...(giftKey ? { giftKey } : {}), ...(t ? { trancheId: t.id } : {}), at, by };
  const note = !t ? "No payment term is waiting for a payment, so this one releases nothing. Add a payment term in an amendment, or release one by hand." : Math.abs(t.amount - amount) >= 0.01 ? `Received ${amount} ${p.currency} for ${t.label}, which expected ${t.amount}. Matched anyway: check it.` : `Matched to ${t.label}.`;
  const next = { ...p, payments: [...p.payments, payment], log: [...p.log, { at, by, text: `Payment of ${amount} ${p.currency} received on ${date}${payment.ref ? ` (${payment.ref})` : ""}. ${note}` }] };
  return { value: { proposals: put(ps, next), payment, ...(t ? { tranche: t } : {}), note } };
}

// --- Which proposal a payment belongs to ---
// Rule: the proposal id on the payment wins. Otherwise the funder's open proposals whose next tranche expects this amount; with exactly one, it is suggested.
export function matchPayment(ps: Proposals, input: { ref: string; payer: string; amount: number }): { proposalId: string; candidates: string[]; why: string } {
  const byRef = ps.records.find((p) => p.id === input.ref.trim() && !p.closeOut);
  if (byRef) return { proposalId: byRef.id, candidates: [byRef.id], why: `Carries the proposal ${byRef.id}.` };
  const funderId = funderOfPayer(ps.funders, input.payer);
  if (funderId === "") return { proposalId: "", candidates: [], why: "The payer is not a funder or one of a funder's contacts." };
  const open = ps.records.filter((p) => p.funderId === funderId && !p.closeOut && nextForPayment(p) !== undefined);
  const same = open.filter((p) => Math.abs((nextForPayment(p)?.amount ?? 0) - input.amount) < 0.01);
  if (same.length === 1) return { proposalId: same[0]!.id, candidates: open.map((p) => p.id), why: `The next payment of ${same[0]!.id} expects this amount.` };
  return { proposalId: "", candidates: open.map((p) => p.id), why: open.length ? "More than one proposal of this funder could take it. Choose one." : "No proposal of this funder is waiting for a payment." };
}

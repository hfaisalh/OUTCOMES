/**
 * arrivals.ts
 *
 * What it does: a funder's payment that arrives from the CRM as a gift (DECISIONS 505). A gift bought on a funder's own price list
 * (catalogue) is not an ordinary gift: it waits as a funder payment, is matched to one of the funder's proposals, and only then
 * releases work through the proposal's payment terms (DECISIONS 414).
 * Who calls it: modules/00-platform/pickup.ts (taking the gifts out of the ordinary route), actions.ts (counting one as a payment)
 * and app/proposals/arrivals-card.ts (the list a person works from).
 * Depends on: terms.ts (recording and matching a payment). Pure: no database, no screen.
 */

import { nextForPayment, recordPayment } from "./terms.js";
import type { Arrival, Done, Funder, Payment, Proposal, Proposals, Tranche } from "./types.js";

// What an arrival needs from a gift line of the feed.
export interface ArrivalLine { lineId: string; needsFeedback: boolean; priceListId?: string; proposalRef?: string; transactionRef: string; paidDate: string; supporterName: string; amount: number; lineTotal: number | null; quantity: number; currency: string }

const money = (n: number): number => Math.round(n * 100) / 100;
export const arrivalsOf = (ps: Proposals): Arrival[] => ps.arrivals ?? [];

// --- Whose catalogue a gift was bought on ---
/** Rule: a funder is tied to its price list in the CRM by that list's ID. A gift on that list is the funder's. Undefined for any other list, or none. */
export const funderOfCatalogue = (funders: readonly Funder[], priceListId: string | undefined): Funder | undefined => {
  const id = (priceListId ?? "").trim();
  return id === "" ? undefined : funders.find((f) => (f.crmCatalogueId ?? "") === id);
};

// --- Taking funder payments out of the ordinary route ---
export interface Taken { proposals: Proposals; taken: string[]; inWork: { lineId: string; funder: string }[]; changed: boolean }
/**
 * Rule: only a gift that asks for feedback reaches OUTCOMES, and a funder's payment is no exception.
 * Rule: a gift on a funder's price list makes no work order by itself. It is kept as an arrival, once (its line ID).
 * Rule: a gift already counted as a payment, or already waiting, is not added again; a waiting one follows the CRM's amount and date.
 * Rule: a gift already in work as an ordinary gift, then moved to a funder's price list, is never changed silently. It stays as it is and is put in front of a person.
 */
export function takeArrivals(ps: Proposals, lines: readonly ArrivalLine[], inWorkKeys: ReadonlySet<string>, at: string): Taken {
  let arrivals = arrivalsOf(ps), changed = false;
  const taken: string[] = [], inWork: Taken["inWork"] = [];
  const counted = new Set(ps.records.flatMap((p) => p.payments.map((x) => x.giftKey ?? "")));
  for (const l of lines) {
    const f = l.needsFeedback ? funderOfCatalogue(ps.funders, l.priceListId) : undefined;
    if (!f) continue;
    if (inWorkKeys.has(l.lineId)) { inWork.push({ lineId: l.lineId, funder: f.name }); continue; }
    taken.push(l.lineId);
    if (counted.has(l.lineId)) continue;
    const amount = money(l.lineTotal ?? l.amount * (l.quantity || 1));
    const fresh: Arrival = { id: l.lineId, funderId: f.id, date: l.paidDate, amount, currency: l.currency, ref: l.transactionRef, payer: l.supporterName.slice(0, 120), ...(l.proposalRef ? { proposalRef: l.proposalRef } : {}), at };
    const have = arrivals.find((a) => a.id === l.lineId);
    if (!have) { arrivals = [...arrivals, fresh]; changed = true; }
    else if (have.amount !== fresh.amount || have.date !== fresh.date || have.funderId !== fresh.funderId || have.currency !== fresh.currency) { arrivals = arrivals.map((a) => (a.id === l.lineId ? { ...fresh, at: a.at } : a)); changed = true; }
  }
  return { proposals: changed ? { ...ps, arrivals } : ps, taken, inWork, changed };
}

// --- Which proposal an arrival belongs to ---
export interface ArrivalMatch { proposalId: string; candidates: string[]; why: string }
/**
 * Rule (DECISIONS 414): the proposal the gift carries wins. Otherwise the funder's open proposals whose next payment expects this amount:
 * exactly one is suggested. Anything unsure is left for a person to choose.
 * Rule (DECISIONS 505): a funder with no open proposal has nothing to pay into yet. The payment waits, and nothing is released.
 */
export function matchArrival(ps: Proposals, a: Arrival): ArrivalMatch {
  const open = ps.records.filter((p) => p.funderId === a.funderId && !p.closeOut);
  const candidates = open.map((p) => p.id);
  if (open.length === 0) return { proposalId: "", candidates, why: "No proposal for this funder yet." };
  const carried = open.find((p) => p.id === (a.proposalRef ?? "").trim());
  if (carried) return { proposalId: carried.id, candidates, why: `The gift carries proposal ${carried.id}.` };
  const same = open.filter((p) => Math.abs((nextForPayment(p)?.amount ?? -1) - a.amount) < 0.01);
  if (same.length === 1) return { proposalId: same[0]!.id, candidates, why: `The next payment of ${same[0]!.id} expects this amount.` };
  if (open.length === 1) return { proposalId: open[0]!.id, candidates, why: `${open[0]!.id} is this funder's only open proposal.${nextForPayment(open[0]!) ? " The amount differs from its next payment: check it." : " No payment term is waiting, so it will release nothing until one is added."}` };
  return { proposalId: "", candidates, why: "More than one proposal of this funder could take it. Choose one." };
}

// --- Counting an arrival as a payment ---
/**
 * Rule: an arrival is counted on one of ITS funder's proposals, in the proposal's currency, by a person. It becomes a payment that names the gift
 * (so it can never be counted twice) and leaves the waiting list. What it releases is decided by the payment terms, never by the money.
 */
export function acceptArrival(ps: Proposals, arrivalId: string, proposalId: string, by: string, at: string): Done<{ proposals: Proposals; payment: Payment; tranche?: Tranche; note: string }> {
  const a = arrivalsOf(ps).find((x) => x.id === arrivalId);
  if (!a) return { error: "That funder payment is no longer waiting." };
  const p = ps.records.find((x) => x.id === proposalId);
  if (!p || p.funderId !== a.funderId) return { error: "Choose one of this funder's proposals." };
  if (a.currency !== "" && a.currency !== p.currency) return { error: `This payment is in ${a.currency} and the proposal is in ${p.currency}. Prices are never converted: record it by hand on the proposal once the amount in ${p.currency} is known.` };
  const r = recordPayment(ps, proposalId, { date: a.date, amount: a.amount, ref: a.ref, source: "crm", giftKey: a.id }, by, at);
  if ("error" in r) return r;
  return { value: { ...r.value, proposals: { ...r.value.proposals, arrivals: arrivalsOf(r.value.proposals).filter((x) => x.id !== arrivalId) } } };
}

// --- A payment that arrived before its payment term ---
/**
 * Rule (DECISIONS 505): a payment counted while no payment term was waiting releases nothing. When a term is agreed later (the breakdown of
 * what that money covers, in an amendment the funder approves), the waiting payment pays it, oldest first, with no second entry.
 */
export function attachWaiting(p: Proposal): Proposal {
  let next = p;
  for (const pay of p.payments.filter((x) => !x.trancheId)) {
    const t = nextForPayment(next);
    if (!t) break;
    next = { ...next, payments: next.payments.map((x) => (x.id === pay.id ? { ...x, trancheId: t.id } : x)), log: [...next.log, { at: pay.at, by: pay.by, text: `The payment of ${pay.amount} ${pay.currency} received on ${pay.date} now pays ${t.label}.` }] };
  }
  return next;
}

// --- The breakdown: what an amount could cover ---
export interface BreakdownLine { lineId: string; itemName: string; kind: "once" | "living"; price: number; left: number; qty: number; cost: number }
/**
 * Rule (DECISIONS 414): what a payment releases is written in a payment term, never worked out from the money. This only SUGGESTS the term:
 * for each open line, in order, as many whole units (or months of a living line) as the amount still covers at the proposal's own prices,
 * never more than the line has left. A part payment never buys half an item; what is left over is said.
 */
export function suggestBreakdown(p: Proposal, amount: number): { lines: BreakdownLine[]; used: number; over: number } {
  let rest = money(amount);
  const lines: BreakdownLine[] = [];
  for (const l of p.lines.filter((x) => !x.closed)) {
    const planned = p.tranches.flatMap((t) => t.releases).filter((r) => r.lineId === l.id).reduce((n, r) => n + r.qty, 0);
    const left = (l.kind === "living" ? (l.months ?? 0) : l.qty) - planned;
    const unit = l.kind === "living" ? l.price * l.qty : l.price; // a month of a living line pays for every beneficiary on it
    if (left <= 0 || !(unit > 0)) continue;
    const qty = Math.min(left, Math.floor((rest + 0.001) / unit));
    const cost = money(qty * unit);
    rest = money(rest - cost);
    lines.push({ lineId: l.id, itemName: l.itemName, kind: l.kind, price: unit, left, qty, cost });
  }
  return { lines, used: money(amount - rest), over: rest };
}

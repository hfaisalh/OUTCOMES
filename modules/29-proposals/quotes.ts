/**
 * quotes.ts
 *
 * What it does: price requests to implementing partners and the choice of partner for each line (DECISIONS 414). MWF asks partners to price lines, they answer on their own screen, and MWF chooses who delivers what.
 * Who calls it: actions.ts, the partner's screen (through the server) and the tests. Depends on: types.ts and proposals.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a price request is NOT an order. A partner is never asked to approve anything here; it confirms work only when the work orders reach it in a batch, like every other gift.
 * - Rule: a partner sees only the lines it was asked to price: the item, how many, how long and the proposal's dates. Never the funder, the funder's price or another partner's price.
 * - Rule: quotes can be asked before or after the funder approves, so prices can shape the proposal.
 * - Rule: OUTCOMES suggests the lowest price for each line; a person chooses. A chosen price above the funder's price is warned about, never blocked.
 * - Rule: choosing a partner is MWF's own decision, so it is not an amendment and the funder is not asked.
 */

import { proposalOf, put } from "./proposals.js";
import type { Done, Proposal, Proposals, Quote } from "./types.js";

const clean = (s: unknown, max = 200): string => String(s ?? "").trim().slice(0, max);

// --- Ask partners ---
export function requestQuotes(ps: Proposals, id: string, lineIds: string[], partnerIds: string[], by: string, at: string): Done<{ proposals: Proposals; asked: number }> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const lines = p.lines.filter((l) => lineIds.includes(l.id) && !l.closed);
  if (lines.length === 0) return { error: "Choose at least one line to price." };
  if (partnerIds.length === 0) return { error: "Choose at least one partner to ask." };
  const fresh: Quote[] = [];
  for (const l of lines) for (const partnerId of partnerIds) if (!p.quotes.some((q) => q.lineId === l.id && q.partnerId === partnerId)) fresh.push({ lineId: l.id, partnerId, status: "requested", at });
  if (fresh.length === 0) return { error: "Those partners were already asked to price those lines." };
  return { value: { proposals: put(ps, { ...p, quotes: [...p.quotes, ...fresh], log: [...p.log, { at, by, text: `Price requests sent: ${fresh.length}.` }] }), asked: fresh.length } };
}

// --- A partner answers ---
export function answerQuote(ps: Proposals, id: string, lineId: string, partnerId: string, input: { price?: unknown; currency?: unknown; note?: unknown; decline?: unknown }, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  const q = p?.quotes.find((x) => x.lineId === lineId && x.partnerId === partnerId);
  if (!p || !q) return { error: "That price request was not found." };
  if (p.lines.find((l) => l.id === lineId)?.partnerId !== undefined) return { error: "The organisation has already chosen a partner for this line." };
  const decline = input.decline === true;
  const price = Math.round(Number(input.price) * 100) / 100;
  if (!decline && !(price > 0)) return { error: "Give your price, above zero." };
  const currency = clean(input.currency, 3).toUpperCase() || p.currency;
  const next: Quote = decline ? { lineId, partnerId, status: "declined", at, ...(clean(input.note) ? { note: clean(input.note) } : {}) } : { lineId, partnerId, status: "quoted", price, currency, at, ...(clean(input.note) ? { note: clean(input.note) } : {}) };
  return { value: put(ps, { ...p, quotes: p.quotes.map((x) => (x === q ? next : x)), log: [...p.log, { at, by, text: decline ? `A partner declined to price ${lineId}.` : `A partner priced ${lineId}.` }] }) };
}

// --- MWF chooses ---
// The lowest quote in the proposal currency for a line, else "" (a quote in another currency is shown, never compared).
export function suggestedPartner(p: Proposal, lineId: string): string {
  const quoted = p.quotes.filter((q) => q.lineId === lineId && q.status === "quoted" && (q.currency ?? p.currency) === p.currency).sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  return quoted[0]?.partnerId ?? "";
}

export function choosePartner(ps: Proposals, id: string, lineId: string, partnerId: string, partnerName: string, by: string, at: string): Done<{ proposals: Proposals; warning: string }> {
  const p = proposalOf(ps, id);
  const l = p?.lines.find((x) => x.id === lineId);
  if (!p || !l) return { error: "That line was not found." };
  if (l.closed) return { error: "This line is closed." };
  const q = p.quotes.find((x) => x.lineId === lineId && x.partnerId === partnerId && x.status === "quoted");
  // Rule: a partner's price above the funder's price is said, so MWF sees it would lose money on that line.
  const warning = q?.price !== undefined && (q.currency ?? p.currency) === p.currency && q.price > l.price ? `${partnerName}'s price (${q.price}) is above the funder's price (${l.price}) for ${l.itemName}.` : "";
  const lines = p.lines.map((x) => (x.id === lineId ? { ...x, partnerId } : x));
  return { value: { proposals: put(ps, { ...p, lines, log: [...p.log, { at, by, text: `${partnerName} chosen for ${l.itemName} (${l.id}).` }] }), warning } };
}

// --- What a partner sees ---
export interface PartnerRequest { proposalId: string; proposalName: string; start: string; end: string; lineId: string; itemName: string; kind: "once" | "living"; qty: number; months?: number; status: Quote["status"]; price?: number; currency?: string; note?: string; chosen: boolean }
// Rule: only this partner's own requests, with no funder, no funder price and no other partner's price.
export function partnerRequests(ps: Proposals, partnerId: string): PartnerRequest[] {
  return ps.records.filter((p) => !p.closeOut).flatMap((p) => p.quotes.filter((q) => q.partnerId === partnerId).map((q) => {
    const l = p.lines.find((x) => x.id === q.lineId);
    return l ? { proposalId: p.id, proposalName: p.name, start: p.start, end: p.end, lineId: l.id, itemName: l.itemName, kind: l.kind, qty: l.qty, ...(l.months ? { months: l.months } : {}), status: q.status, ...(q.price !== undefined ? { price: q.price, currency: q.currency } : {}), ...(q.note ? { note: q.note } : {}), chosen: l.partnerId === partnerId } : null;
  }).filter((x): x is PartnerRequest => x !== null));
}

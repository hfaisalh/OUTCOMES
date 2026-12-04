/**
 * arrivals-card.ts
 *
 * What it does: the "Funder payments waiting" card (DECISIONS 505): each gift that arrived from the CRM on a funder's own price list and is not counted on a proposal yet, with the proposal OUTCOMES suggests and one button to count it.
 * Who calls it: app/gifts/gifts-page.ts and app/proposals/proposals-page.ts, so the payment is seen where gifts arrive and where proposals are run.
 * Depends on: the rules in modules/29-proposals/arrivals.ts, the money and date helpers. Pure: a View in, HTML out. The form is sent by app/proposals/proposals-events.ts.
 * UX: nothing is shown when nothing waits. One payment a block; the suggestion is said in words; with no proposal there is no button, only what to do next.
 */

import { arrivalsOf, matchArrival } from "../../modules/29-proposals/arrivals";
import type { Arrival, Proposals } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";

// --- One waiting payment ---
function arrivalBlock(ps: Proposals, a: Arrival): string {
  const funder = ps.funders.find((f) => f.id === a.funderId)?.name ?? a.funderId;
  const m = matchArrival(ps, a);
  const names = new Map(ps.records.map((p) => [p.id, p.name]));
  const facts = `<div class="arv-what"><b>${esc(funder)}</b><span class="arv-amt">${money(a.amount, a.currency)}</span></div>
    <div class="muted">Paid ${esc(shortDate(a.date))}${a.ref ? `, order ${esc(a.ref)}` : ""}${a.payer && a.payer !== funder ? `, from ${esc(a.payer)}` : ""}</div>`;
  if (m.candidates.length === 0) return `<li class="arv">${facts}<p class="arv-why"><span class="pill unrouted">No proposal for this funder yet</span> It waits here and releases nothing. Make the proposal on Proposals, then count this payment on it.</p></li>`;
  const options = m.candidates.map((id) => `<option value="${esc(id)}"${id === m.proposalId ? " selected" : ""}>${esc(id)} ${esc(names.get(id) ?? "")}</option>`).join("");
  return `<li class="arv">${facts}<p class="arv-why">${esc(m.why)}</p>
    <form class="arv-form" data-prp-form="arrival" data-arrival="${esc(a.id)}"><label>Proposal<select name="proposalId" required>${m.proposalId ? "" : `<option value="">Choose a proposal</option>`}${options}</select></label><button type="submit" class="primary">Count as its payment</button></form></li>`;
}

// --- The card ---
export function arrivalsCard(v: View): string {
  const ps = v.proposals;
  const waiting = ps ? arrivalsOf(ps) : [];
  if (!ps || waiting.length === 0) return "";
  return `<div class="card arvs" id="funder-payments"><div class="op-head"><h2>Funder payments waiting</h2><span class="pill blue">${waiting.length}</span></div>
    <p class="muted">These gifts came on a funder's own price list, so they made no work by themselves. Count each on the proposal it pays; the proposal's payment terms then decide what work it releases.</p>
    <ul class="arv-list">${waiting.map((a) => arrivalBlock(ps, a)).join("")}</ul></div>`;
}

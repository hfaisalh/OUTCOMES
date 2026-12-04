/**
 * arrivals-card.ts
 *
 * What it does: the "Funder payments waiting" list (DECISIONS 505, a list since DECISIONS 513): one line for each gift that arrived from the CRM on a funder's own price list and is not counted on a proposal yet: who paid, when, the order, the amount and what OUTCOMES suggests, in a few words. A line opens the payment's window, where it is counted.
 * Who calls it: app/gifts/gifts-page.ts and app/proposals/proposals-page.ts, so the payment is seen where gifts arrive and where proposals are run.
 * Depends on: the rules in modules/29-proposals/arrivals.ts, the money and date helpers. Pure: a View in, HTML out. The window is app/proposals/arrival-window.ts.
 * UX: nothing is shown when nothing waits. One payment a line, on one line; the reasons and the form are in the window.
 */

import { arrivalsOf, matchArrival } from "../../modules/29-proposals/arrivals";
import type { Arrival, Proposals } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";

// --- What OUTCOMES suggests, in a few words (the window says why) ---
export function suggestionPill(ps: Proposals, a: Arrival): string {
  const m = matchArrival(ps, a);
  if (m.candidates.length === 0) return `<span class="pill unrouted">No proposal yet</span>`;
  return m.proposalId ? `<span class="pill ready" title="${esc(m.why)}">Suggested: ${esc(m.proposalId)}</span>` : `<span class="pill review" title="${esc(m.why)}">Choose a proposal</span>`;
}

// --- One waiting payment, as a line ---
function line(ps: Proposals, a: Arrival): string {
  const funder = ps.funders.find((f) => f.id === a.funderId)?.name ?? a.funderId;
  return `<tr class="rowlink" data-arvwin="${esc(a.id)}" tabindex="0" title="Open this payment"><td class="clip" title="${esc(funder)}"><b>${esc(funder)}</b></td><td>${esc(shortDate(a.date))}</td><td class="clip">${esc(a.ref)}</td><td class="arv-amt">${money(a.amount, a.currency)}</td><td>${suggestionPill(ps, a)}</td><td class="acts"><button type="button" data-arvwin="${esc(a.id)}" aria-haspopup="dialog">Open</button></td></tr>`;
}

// --- The card ---
export function arrivalsCard(v: View): string {
  const ps = v.proposals;
  const waiting = ps ? arrivalsOf(ps) : [];
  if (!ps || waiting.length === 0) return "";
  return `<div class="card arvs" id="funder-payments"><div class="op-head"><h2>Funder payments waiting</h2><span class="pill blue">${waiting.length}</span></div>
    <p class="muted">These gifts came on a funder's own price list, so they made no work by themselves. Open one to count it on the proposal it pays; the proposal's payment terms then decide what work it releases.</p>
    <div class="tablewrap"><table class="arv-table gridlines"><thead><tr><th>Funder</th><th>Paid</th><th>Order</th><th>Amount</th><th>Suggestion</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${waiting.map((a) => line(ps, a)).join("")}</tbody></table></div></div>`;
}

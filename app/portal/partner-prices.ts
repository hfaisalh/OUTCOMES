/**
 * partner-prices.ts
 *
 * What it does: the "Price requests" card on the partner's own screen (DECISIONS 414): the lines MWF asked this partner to price, each with how many, how long and the dates, a box for the partner's price, and Decline.
 * Who calls it: app/portal/partner-home.ts. The buttons are handled in app/portal/partner-prices-session.ts. Depends on: the partner slice type, the date helper and esc. Pure: the slice in, HTML out.
 *
 * Rule: it says plainly, at the top and on every line, that this is a price request and not an order. Work starts only when it reaches the partner in a batch, like every gift.
 */

import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { shortDate } from "../shared/dates";
import { esc } from "./partner-outcomes";
import { REQ } from "../shared/required-mark";

export function priceRequestsCardHtml(slice: PartnerSlice, error: string): string {
  const reqs = slice.priceRequests ?? [];
  if (reqs.length === 0) return "";
  const rows = reqs.map((r) => {
    const size = r.kind === "living" ? `${r.qty} beneficiaries for ${r.months} months` : `${r.qty}`;
    const when = r.start || r.end ? `${r.start ? shortDate(r.start) : "?"} to ${r.end ? shortDate(r.end) : "?"}` : "Dates to be agreed";
    const state = r.chosen ? '<span class="pill blue">The organisation chose you. Wait for the work to reach you in a batch</span>'
      : r.status === "quoted" ? `<span class="pill ready">You priced it: ${esc(String(r.price))} ${esc(r.currency ?? "")}</span>`
      : r.status === "declined" ? '<span class="pill done">You declined</span>' : '<span class="pill unrouted">Waiting for your price</span>';
    const form = r.chosen ? "" : `<form class="prp-form prp-row" data-prq data-id="${esc(r.proposalId)}" data-line="${esc(r.lineId)}">
      <label>Your price${r.kind === "living" ? " a month, per beneficiary" : " per unit"} ${REQ}<input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" value="${r.price ?? ""}" required></label>
      <label>Note <span class="muted">(optional)</span><input name="note" autocomplete="off" value="${esc(r.note ?? "")}"></label>
      <button type="button" data-action="pt-prq-send" data-id="${esc(r.proposalId)}" data-line="${esc(r.lineId)}">${r.status === "quoted" ? "Change my price" : "Send my price"}</button><button type="button" data-action="pt-prq-decline" data-id="${esc(r.proposalId)}" data-line="${esc(r.lineId)}">Decline</button></form>`;
    return `<li class="prq-item"><div><b>${esc(r.itemName)}</b>: ${esc(size)} <span class="muted">(${esc(r.proposalName)}, ${esc(when)})</span></div>${state}${form}</li>`;
  }).join("");
  return `<section class="card" aria-labelledby="prq-h"><h2 id="prq-h">Price requests</h2>
    <p class="note"><b>These are price requests, not orders. Do not start any work.</b> The organisation compares prices and chooses a partner. If chosen, the work reaches you later in a batch to confirm, like every gift.</p>
    ${error ? `<p class="prp-error" role="alert">${esc(error)}</p>` : ""}<ul class="phome-list">${rows}</ul></section>`;
}

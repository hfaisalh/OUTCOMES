/**
 * proposal-items.ts
 *
 * What it does: the Items tab of a proposal (DECISIONS 414): its lines (transactional, delivered once; or living, running monthly), what each is worth, how much is released, and adding a line from the funder's price list. A draft line can be taken out; an approved line can only be closed, in an amendment.
 * Who calls it: proposal-window.ts. Depends on: modules/29-proposals (lines and values) and the money helper. Pure: data in, HTML out.
 *
 * UX: the price comes from the funder's price list, shown beside each item; typing a price is optional, for a price agreed in negotiation. Months is asked only for a line that runs monthly.
 */

import { isApproved, lineValue, releasedOf } from "../../modules/29-proposals/proposals";
import type { Funder, Proposal } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { esc } from "../shared/pages";
import { REQ } from "../shared/required-mark";

export function itemsTab(p: Proposal, funder: Funder | undefined, partnerName: (id: string) => string): string {
  const rows = p.lines.map((l) => {
    const approved = isApproved(p, l), done = releasedOf(p, l.id);
    const state = l.closed ? `<span class="pill done">Closed at ${l.closed.qty}</span><div class="muted">${esc(l.closed.reason)}</div>` : approved ? '<span class="pill ready">Approved</span>' : `<span class="pill unrouted">${l.version === 1 ? "Proposed" : `In amendment ${l.version - 1}`}</span>`;
    const size = l.kind === "living" ? `${l.qty} for ${l.months} months` : `${l.qty}`;
    const out = l.kind === "living" ? `${done} of ${l.months} months` : `${done} of ${l.qty}`;
    const act = l.closed || p.closeOut ? "" : approved
      ? `<details class="prp-inline"><summary>Close</summary><form class="prp-form" data-prp-form="line-close" data-id="${esc(p.id)}" data-line="${esc(l.id)}"><label>Why ${REQ}<input name="reason" required autocomplete="off" placeholder="For example site flooded"></label><button type="submit">Close at ${done} in an amendment</button></form></details>`
      : `<button type="button" data-prp="line-remove" data-id="${esc(p.id)}" data-line="${esc(l.id)}">Take out</button>`;
    return `<tr><td>${esc(l.id)}</td><td><b>${esc(l.itemName)}</b><div class="muted">${l.kind === "living" ? "Runs monthly (complete and report loop)" : "Delivered once"}</div></td><td class="num">${size}</td><td class="num">${money(l.price, p.currency)}${l.kind === "living" ? " a month" : ""}</td><td class="num">${money(lineValue(l), p.currency)}</td><td>${state}</td><td class="num">${out}</td><td>${l.partnerId ? esc(partnerName(l.partnerId)) : '<span class="muted">Not chosen</span>'}</td><td>${act}</td></tr>`;
  }).join("");
  const table = p.lines.length ? `<div class="twrap"><table><thead><tr><th>Line</th><th>Item</th><th class="num">How many</th><th class="num">Price</th><th class="num">Worth</th><th>Where</th><th class="num">Released</th><th>Partner</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<div class="empty">No lines yet. Add the first item below.</div>`;
  const cat = funder?.catalogue ?? [];
  const add = p.closeOut ? "" : !cat.length ? `<p class="muted">The funder's price list is empty. Open Funders and price lists to add what you offer it.</p>` : `<form class="prp-form" data-prp-form="line-add" data-id="${esc(p.id)}"><h3>Add a line</h3>
    <div class="prp-row"><label>Item ${REQ}<select name="itemId" required><option value="">Choose from the price list</option>${cat.map((c) => `<option value="${esc(c.itemId)}">${esc(c.itemName)}, ${money(c.price, funder?.currency ?? "")}</option>`).join("")}</select></label>
      <label>Kind<select name="kind" data-prp-kind><option value="once">Delivered once</option><option value="living">Runs monthly</option></select></label>
      <label>How many ${REQ}<input name="qty" type="number" inputmode="numeric" min="1" step="1" required></label>
      <label class="prp-months" hidden>Months<input name="months" type="number" inputmode="numeric" min="1" step="1"></label>
      <label>Price <span class="muted">(optional)</span><input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="From the price list"></label></div>
    <button type="submit">Add line</button><p class="muted">${p.versions.some((v) => v.status === "approved") ? "The funder has approved this proposal, so a new line goes into an amendment for the funder to approve." : "Lines can be changed freely until the proposal is sent to the funder."}</p></form>`;
  return `${table}${add}`;
}

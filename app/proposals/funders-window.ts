/**
 * funders-window.ts
 *
 * What it does: the Funders and price lists window (DECISIONS 414). Funders down the left; the chosen funder's name, currency, the other names its payments may come from, and its catalogue (the items MWF offers it, at the funder's prices) on the right.
 * Who calls it: proposal-window.ts (renderProposals), which puts it on the screen. Depends on: modules/29-proposals types, the money helper and esc. Pure: data in, HTML out.
 *
 * UX: a labelled field for everything; the error is announced under the form; items are chosen from the list OUTCOMES knows, so the item keeps its workflow, cause and SDG; it stacks to one column on a phone.
 */

import type { Proposals } from "../../modules/29-proposals/types";
import { money } from "../gifts/gift-money";
import { esc } from "../shared/pages";

export function fundersWindowHtml(ps: Proposals, chosen: string, items: { id: string; name: string }[], error: string, hasAdmin: (funderId: string) => boolean = () => false): string {
  const f = ps.funders.find((x) => x.id === chosen) ?? ps.funders[0];
  const list = ps.funders.map((x) => `<li><button type="button" class="prp-fpick${x.id === f?.id ? " on" : ""}" data-prp="pick-funder" data-id="${esc(x.id)}" aria-current="${x.id === f?.id}">${esc(x.name)} <span class="muted">${esc(x.currency)}, ${x.catalogue.length} item${x.catalogue.length === 1 ? "" : "s"}</span></button></li>`).join("");
  const add = `<form class="prp-form" data-prp-form="funder-add"><h3>Add a funder</h3>
    <label>Name<input name="name" required autocomplete="off" placeholder="For example Sample Foundation"></label>
    <label>Currency<input name="currency" required maxlength="3" autocomplete="off" placeholder="GBP" style="text-transform:uppercase"></label>
    <button type="submit">Add funder</button></form>`;
  const used = new Set(f?.catalogue.map((c) => c.itemId) ?? []);
  const detail = !f ? `<div class="empty">No funders yet. Add the first one on the left: its name and the currency it pays in.</div>` : `
    <form class="prp-form" data-prp-form="funder-edit" data-id="${esc(f.id)}"><h3>${esc(f.name)} <span class="muted">${esc(f.id)}</span></h3>
      ${hasAdmin(f.id) ? "" : `<p><button type="button" class="linkbtn" data-invite-admin="funder" data-id="${esc(f.id)}" title="Make a sign-in for this funder's administrator, who then adds its own people">Invite their administrator</button></p>`}
      <div class="prp-row"><label>Name<input name="name" value="${esc(f.name)}" required autocomplete="off"></label><label>Currency<input name="currency" value="${esc(f.currency)}" maxlength="3" required autocomplete="off"></label></div>
      <label>Other names its payments come from <span class="muted">(one a line: a finance office, a director)</span><textarea name="contacts" rows="2">${esc(f.contacts.join("\n"))}</textarea></label>
      <button type="submit">Save funder</button></form>
    <section><h3>Price list <span class="muted">(${f.catalogue.length})</span></h3>
      ${f.catalogue.length ? `<div class="twrap"><table><thead><tr><th>Item</th><th class="num">Price</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${f.catalogue.map((c) => `<tr><td>${esc(c.itemName)}</td><td class="num">${money(c.price, f.currency)}</td><td><button type="button" data-prp="cat-remove" data-funder="${esc(f.id)}" data-item="${esc(c.itemId)}">Remove</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Nothing yet. Add what you offer this funder, at the price agreed with it.</p>`}
      <form class="prp-form prp-row" data-prp-form="cat-set" data-id="${esc(f.id)}">
        <label>Item<select name="itemId" required><option value="">Choose an item</option>${items.map((i) => `<option value="${esc(i.id)}" data-name="${esc(i.name)}">${esc(i.name)}${used.has(i.id) ? " (change its price)" : ""}</option>`).join("")}</select></label>
        <label>Price (${esc(f.currency)})<input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>
        <button type="submit">Save price</button></form>
      <p class="muted">A proposal copies the price when a line is added, so changing a price here never changes a proposal already made.</p></section>`;
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="fw-title"><div class="pf-box prp-box">
    <header role="none" class="gw-head"><div><h2 id="fw-title">Funders and price lists</h2><div class="gw-sub muted">A funder pays for proposals. Its price list holds what you offer it, in its own currency.</div></div><button type="button" data-prp="close" aria-label="Close">Close</button></header>
    ${error ? `<p class="prp-error" role="alert">${esc(error)}</p>` : ""}
    <div class="pf-body"><div class="prp-split"><aside>${ps.funders.length ? `<ul class="prp-flist">${list}</ul>` : ""}${add}</aside><div class="prp-main">${detail}</div></div></div></div></div>`;
}

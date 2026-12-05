/**
 * funder-window.ts
 *
 * What it does: a funder's profile (DECISIONS 414, laid out as a profile in DECISIONS 421), in four tabs: Details (name, currency, the other names its payments come from, and Invite their administrator while it has none), Price list (what MWF offers it, at its prices), Proposals (its proposals, each opening the proposal window) and People (who signs in for it). A new funder opens on its details only.
 * Who calls it: proposals-events.ts (renderProposals). Depends on: modules/29-proposals (types, status, totals), the money helper, the shared window tabs and esc. Pure: data in, HTML out.
 *
 * UX: a dialog like every other window; every field labelled; the error announced under the header; items come from the list OUTCOMES knows, so each keeps its workflow, cause and SDG.
 */

import { agreedValue, receivedValue } from "../../modules/29-proposals/proposals";
import { statusOf, STATUS_WORDS } from "../../modules/29-proposals/status";
import type { Proposals } from "../../modules/29-proposals/types";
import { FUNDER_ACCESS, funderAccessOf } from "../../modules/29-proposals/funder-access";
import { money } from "../gifts/gift-money";
import { shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";
import { windowTabs, winPanel, winTabOf } from "../shared/window-tabs";
import { funderOrgBlock } from "../super/funder-block";
import { REQ } from "../shared/required-mark";

export interface FunderWindowData { proposals: Proposals; id: string; items: { id: string; name: string }[]; people: { email: string; name: string; access?: string; active?: boolean; lastSignIn?: string }[]; chosenTab?: { subject: string; tab: string }; error: string; roleNames?: Record<string, string>; superLinks?: import("../shared/pages").View["superLinks"] /* which funders run their own organisation (DECISIONS 503) */; live?: boolean } // roleNames: the names of the roles this organisation added (DECISIONS 430)

// --- A new funder: its name and currency ---
function newFunderHtml(error: string): string {
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="fnw-title"><div class="pf-box small">
    <header role="none" class="gw-head"><div><h2 id="fnw-title">New funder</h2><div class="gw-sub muted">An organisation that pays for proposals, in its own currency.</div></div><button type="button" data-prp="close" aria-label="Close">Close</button></header>
    <form class="prp-form pf-body" data-prp-form="funder-add">
      <label>Name ${REQ}<input name="name" required autocomplete="off" placeholder="For example Sample Foundation"></label>
      <label>Currency ${REQ}<input name="currency" required maxlength="3" autocomplete="off" placeholder="GBP" style="text-transform:uppercase"></label>
      ${error ? `<p class="prp-error" role="alert">${esc(error)}</p>` : ""}
      <p class="muted">You can also make a funder together with its administrator on Users.</p>
      <div class="actions"><button type="submit" class="primary">Add funder</button><button type="button" data-prp="close">Cancel</button></div></form></div></div>`;
}

export function funderWindowHtml(d: FunderWindowData): string {
  if (d.id === "") return newFunderHtml(d.error);
  const f = d.proposals.funders.find((x) => x.id === d.id);
  if (!f) return "";
  const mine = d.proposals.records.filter((p) => p.funderId === f.id);
  const used = new Set(f.catalogue.map((c) => c.itemId));
  const tabs = [{ id: "details", label: "Details" }, { id: "prices", label: "Price list", count: f.catalogue.length }, { id: "proposals", label: "Proposals", count: mine.length }, { id: "people", label: "People", count: d.people.length }];
  const current = winTabOf(d.chosenTab, f.id, tabs);
  const panel = (id: string, html: string) => `<div ${winPanel("fnd", id, current)}>${html}</div>`;
  const invite = d.people.some((p) => funderAccessOf(p.access) === "admin") ? "" : `<p><button type="button" class="linkbtn" data-invite-admin="funder" data-id="${esc(f.id)}" title="Make a sign-in for this funder's administrator, who then adds its own people">Invite their administrator</button></p>`;
  const details = `<form class="prp-form" data-prp-form="funder-edit" data-id="${esc(f.id)}">
      <div class="prp-row"><label>Name ${REQ}<input name="name" value="${esc(f.name)}" required autocomplete="off"></label><label>Currency ${REQ}<input name="currency" value="${esc(f.currency)}" maxlength="3" required autocomplete="off"></label></div>
      <label>Other names its payments come from <span class="muted">(one a line: a finance office, a director)</span><textarea name="contacts" rows="2">${esc(f.contacts.join("\n"))}</textarea></label>
      <label>CRM price list ID <span class="muted">(optional: the funder's own price list in the CRM. A gift bought on it arrives as this funder's payment)</span><input name="crmCatalogueId" value="${esc(f.crmCatalogueId ?? "")}" maxlength="40" autocomplete="off" inputmode="numeric"></label>
      <button type="submit">Save funder</button></form>${invite}${d.live ? funderOrgBlock(d.superLinks, f.id, f.name) : ""}`;
  const prices = `${f.catalogue.length ? `<div class="twrap"><table><thead><tr><th>Item</th><th class="num">Price</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${f.catalogue.map((c) => `<tr><td>${esc(c.itemName)}</td><td class="num">${money(c.price, f.currency)}</td><td><button type="button" data-prp="cat-remove" data-funder="${esc(f.id)}" data-item="${esc(c.itemId)}">Remove</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Nothing yet. Add what you offer this funder, at the price agreed with it.</p>`}
    <form class="prp-form prp-row" data-prp-form="cat-set" data-id="${esc(f.id)}">
      <label>Item ${REQ}<select name="itemId" required><option value="">Choose an item</option>${d.items.map((i) => `<option value="${esc(i.id)}" data-name="${esc(i.name)}">${esc(i.name)}${used.has(i.id) ? " (change its price)" : ""}</option>`).join("")}</select></label>
      <label>Price (${esc(f.currency)}) ${REQ}<input name="price" type="number" inputmode="decimal" min="0.01" step="0.01" required></label>
      <button type="submit">Save price</button></form>
    <p class="muted">A proposal copies the price when a line is added, so changing a price here never changes a proposal already made.</p>`;
  const props = mine.length ? `<div class="twrap"><table><thead><tr><th>Proposal</th><th>Where it stands</th><th class="num">Agreed</th><th class="num">Received</th></tr></thead><tbody>${mine.map((p) => `<tr class="rowlink" data-prp="open" data-id="${esc(p.id)}" tabindex="0"><td><b>${esc(p.name)}</b> <span class="muted">${esc(p.id)}</span></td><td>${STATUS_WORDS[statusOf(p)]}</td><td class="num">${money(agreedValue(p), p.currency)}</td><td class="num">${money(receivedValue(p), p.currency)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">No proposals yet.</p>`;
  const people = d.people.length ? `<ul class="phome-list">${d.people.map((p) => `<li><b>${esc(p.name)}</b> <span class="muted">${esc(p.email)}</span> ${esc(d.roleNames?.[p.access ?? ""] ?? FUNDER_ACCESS.find((a) => a.id === funderAccessOf(p.access))?.name ?? "")}${p.active === false ? ", paused" : ""} <span class="muted">${p.lastSignIn ? `last signed in ${shortDateTime(p.lastSignIn)}` : "not signed in yet"}</span></li>`).join("")}</ul><p class="muted">The funder's administrator adds and manages its own people on its screen. Manage them here on Users, Funders tab.</p>` : `<p class="muted">No one signs in for this funder yet.</p>${invite}`;
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="fnw-title"><div class="pf-box prp-box">
    <header role="none" class="gw-head"><div><h2 id="fnw-title">${esc(f.name)}</h2><div class="gw-sub muted">${esc(f.id)}, in ${esc(f.currency)}. ${mine.length} proposal${mine.length === 1 ? "" : "s"}.</div></div><button type="button" data-prp="close" aria-label="Close">Close</button></header>
    ${d.error ? `<p class="prp-error" role="alert">${esc(d.error)}</p>` : ""}
    <div class="pf-body prp-tabs">${windowTabs("fnd", f.id, tabs, current, "Sections of this funder")}
      ${panel("details", details)}${panel("prices", prices)}${panel("proposals", props)}${panel("people", people)}</div></div></div>`;
}

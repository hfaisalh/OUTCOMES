/**
 * source-order-window.ts
 *
 * What it does: the two windows of a Source order (DECISIONS 531). New: the Source, the project, a name, who the report goes to, the date and the month. An order: its details, its items (add and take off while a draft), and its actions: Approve, Copy for next month, Remove draft.
 * Who calls it: source-events.ts (renderSourceOrders). Depends on: modules/39-source-orders (values, names, the open Sources), the money and date helpers and esc. Pure: data in, HTML out.
 *
 * UX: a dialog like every other window; every field labelled; a refusal is announced under the header; an approved order is shown, not edited; the one main action is always the primary button.
 */

import { lineValue, orderValue } from "../../modules/39-source-orders/orders";
import { openSources, sourceName } from "../../modules/39-source-orders/sources";
import type { SourceOrder, SourceOrders } from "../../modules/39-source-orders/types";
import { money } from "../gifts/gift-money";
import { shortDate, shortDateTime } from "../shared/dates";
import { esc } from "../shared/pages";
import { monthWords, statusPill } from "./source-orders-tab";
import { REQ } from "../shared/required-mark";

export interface SourceWindowData { orders: SourceOrders; id: string; projects: { id: string; name: string }[]; items: { id: string; name: string }[]; canApprove: boolean; today: string; error: string }

// --- The fields an order's details share: new and draft ---
function detailFields(d: SourceWindowData, o: Partial<SourceOrder>): string {
  const sources = openSources(d.orders), kept = o.sourceId && !sources.some((s) => s.id === o.sourceId) ? [{ id: o.sourceId, name: `${sourceName(d.orders, o.sourceId)} (retired)` }] : [];
  const option = (x: { id: string; name: string }, chosen: string | undefined) => `<option value="${esc(x.id)}"${x.id === chosen ? " selected" : ""}>${esc(x.name)}</option>`;
  return `<div class="prp-row"><label>Source ${REQ}<select name="sourceId" required><option value="">Choose a Source</option>${[...kept, ...sources].map((s) => option(s, o.sourceId)).join("")}</select></label>
      <label>Project ${REQ}<select name="projectId" required><option value="">Choose a project</option>${d.projects.map((p) => option(p, o.projectId)).join("")}</select></label></div>
    <label>Name of the order ${REQ}<input name="name" value="${esc(o.name ?? "")}" required maxlength="100" autocomplete="off" placeholder="For example Free meals kitchen"></label>
    <div class="prp-row"><label>Report goes to ${REQ}<input name="reportTo" value="${esc(o.reportTo ?? "")}" required maxlength="100" autocomplete="off" placeholder="For example Management committee"></label>
      <label>Finance reference <span class="muted">(optional)</span><input name="ref" value="${esc(o.ref ?? "")}" maxlength="60" autocomplete="off" placeholder="A ledger code or a minute number"></label></div>
    <div class="prp-row"><label>Date of the order ${REQ}<input name="date" type="date" value="${esc(o.date ?? d.today)}" required></label>
      <label>Month it is for <span class="muted">(optional, for a standing programme)</span><input name="period" type="month" value="${esc(o.period ?? "")}"></label></div>`;
}

const errorHtml = (error: string): string => (error ? `<p class="prp-error" role="alert">${esc(error)}</p>` : "");

// --- A new order ---
export function newSourceOrderHtml(d: SourceWindowData): string {
  const stuck = openSources(d.orders).length === 0 ? "Add a Source first, on the Sources tab." : d.projects.length === 0 ? "Make the project first, on the Projects page." : "";
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="sow-title"><div class="pf-box prp-box so-box">
    <header role="none" class="gw-head"><div><h2 id="sow-title">New Source order</h2><div class="gw-sub muted">Work paid from the organisation's own money, tied to no gift.</div></div><button type="button" data-so="close" aria-label="Close">Close</button></header>
    ${errorHtml(d.error)}
    <form class="prp-form pf-body" data-so-form="create">
      ${stuck ? `<p class="note" role="status">${stuck}</p>` : detailFields(d, {})}
      <p class="muted">A project has one origin. Choose a project that gifts or a funder do not already pay for.</p>
      <div class="actions"><button type="submit" class="primary"${stuck ? " disabled" : ""}>Make the order</button><button type="button" data-so="close">Cancel</button></div></form></div></div>`;
}

// --- An order ---
export function sourceOrderWindowHtml(d: SourceWindowData): string {
  const o = d.orders.orders.find((x) => x.id === d.id);
  if (!o) return "";
  const draft = o.status === "draft", project = d.projects.find((p) => p.id === o.projectId)?.name ?? o.projectId;
  const next = d.orders.orders.find((x) => x.copiedFrom === o.id);
  const sub = `${esc(o.id)} · ${esc(sourceName(d.orders, o.sourceId))} · ${esc(project)}${monthWords(o.period) ? ` · ${monthWords(o.period)}` : ""}`;
  const facts = `<dl class="so-facts"><div><dt>Source</dt><dd>${esc(sourceName(d.orders, o.sourceId))}</dd></div><div><dt>Project</dt><dd>${esc(project)}</dd></div><div><dt>Report goes to</dt><dd>${esc(o.reportTo)}</dd></div>
      <div><dt>Date</dt><dd>${esc(shortDate(o.date))}</dd></div><div><dt>Month</dt><dd>${monthWords(o.period) || '<span class="muted">Not monthly</span>'}</dd></div><div><dt>Finance reference</dt><dd>${o.ref ? esc(o.ref) : '<span class="muted">None</span>'}</dd></div>
      <div><dt>Raised</dt><dd>${esc(o.createdBy)}, ${esc(shortDateTime(o.createdAt))}</dd></div><div><dt>Approved</dt><dd>${o.approvedBy ? `${esc(o.approvedBy)}, ${esc(shortDateTime(o.approvedAt ?? ""))}` : '<span class="muted">Not yet</span>'}</dd></div></dl>`;
  const details = draft ? `<form class="prp-form" data-so-form="edit" data-id="${esc(o.id)}">${detailFields(d, o)}<button type="submit">Save details</button></form>` : facts;
  const rows = o.lines.map((l) => `<tr><td>${esc(l.itemName)}${l.kind === "living" ? ` <span class="pill blue">Monthly support, month ${l.month ?? 1}</span>` : ""}</td><td class="num">${l.qty.toLocaleString("en-GB")}</td><td class="num">${money(l.price, o.currency)}</td><td class="num">${money(lineValue(l), o.currency)}</td>
      ${draft ? `<td><button type="button" data-so="line-drop" data-id="${esc(o.id)}" data-line="${esc(l.id)}">Take off</button></td>` : ""}</tr>`).join("");
  const items = o.lines.length ? `<div class="twrap"><table><thead><tr><th>Item</th><th class="num">How many</th><th class="num">Price</th><th class="num">Value</th>${draft ? '<th><span class="sr-only">Actions</span></th>' : ""}</tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><th colspan="3">Total</th><th class="num">${money(orderValue(o), o.currency)}</th>${draft ? "<th></th>" : ""}</tr></tfoot></table></div>` : `<p class="empty">No items yet. Add the first one below.</p>`;
  const taken = new Set(o.lines.map((l) => l.itemId));
  const addForm = !draft ? "" : d.items.length === 0 ? `<p class="note" role="status">There are no items yet. Load your Catalogue items file on Data files, then add items here.</p>` : `<form class="prp-form prp-row" data-so-form="line-add" data-id="${esc(o.id)}">
      <label>Item ${REQ}<select name="itemId" required data-so-item><option value="">Choose an item</option>${d.items.filter((i) => !taken.has(i.id)).map((i) => `<option value="${esc(i.id)}" data-name="${esc(i.name)}" data-price="${d.orders.prices[i.id] ?? ""}">${esc(i.name)}</option>`).join("")}</select></label>
      <label>Kind<select name="kind"><option value="once">Delivered once</option><option value="living">Monthly support</option></select></label>
      <label>How many ${REQ}<input name="qty" type="number" inputmode="numeric" min="1" step="1" required></label>
      <label>Price${o.currency ? ` (${esc(o.currency)})` : ""} ${REQ}<input name="price" type="number" inputmode="decimal" min="0" step="0.01" required></label>
      <button type="submit">Add item</button></form>
    <p class="muted">Items come from your own items list, the same one a gift uses, so each goes to its own workflow. The price you type is remembered as your own price for the item.</p>`;
  const actions = draft
    ? `<div class="actions so-foot">${d.canApprove ? `<button type="button" class="primary" data-so="approve" data-id="${esc(o.id)}"${o.lines.length ? "" : ' disabled title="Add an item first"'}>Approve and release</button>` : `<span class="muted">A manager approves this order.</span>`}<button type="button" data-so="remove" data-id="${esc(o.id)}">Remove draft</button></div>`
    : `<div class="actions so-foot">${next ? `<button type="button" data-so="open" data-id="${esc(next.id)}">Open next month's order (${esc(next.id)})</button>` : `<button type="button" class="primary" data-so="copy" data-id="${esc(o.id)}">Copy for next month</button>`}<span class="muted">Its work orders are in Gifts, under the project ${esc(project)}.</span></div>`;
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="sow-title"><div class="pf-box prp-box so-box">
    <header role="none" class="gw-head"><div><h2 id="sow-title">${esc(o.name)} ${statusPill(o)}</h2><div class="gw-sub muted">${sub}</div></div><button type="button" data-so="close" aria-label="Close">Close</button></header>
    ${errorHtml(d.error)}
    <div class="pf-body so-body"><section aria-label="Details"><h3>Details</h3>${details}</section><section aria-label="Items"><h3>Items</h3>${items}${addForm}</section>${actions}</div></div></div>`;
}

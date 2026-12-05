/**
 * source-orders-tab.ts
 *
 * What it does: the two Source tabs of the Proposals page (DECISIONS 531). Source orders: one row an order with its Source, project, month, value and where it stands; a click opens the order. Sources: the organisation's list of where its own money comes from, with add, rename and retire.
 * Who calls it: app/proposals/proposals-page.ts. Depends on: modules/39-source-orders (values and names), the money and date helpers, and the View. Pure: a View in, HTML out.
 *
 * UX: one row a record and one line a row; a status is always a word; an empty tab says what to do first (a Source, a project, then an order).
 */

import { orderValue } from "../../modules/39-source-orders/orders";
import { sourceName } from "../../modules/39-source-orders/sources";
import { emptySourceOrders, type SourceOrder } from "../../modules/39-source-orders/types";
import { money } from "../gifts/gift-money";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { sourceUi } from "./source-ui";
import { REQ } from "../shared/required-mark";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2027-01" as "Jan 2027"; "" stays "".
export const monthWords = (period: string): string => (/^\d{4}-\d{2}$/.test(period) ? `${MONTHS[Number(period.slice(5)) - 1] ?? ""} ${period.slice(0, 4)}` : "");
export const statusPill = (o: SourceOrder): string => (o.status === "approved" ? '<span class="pill ready">Approved</span>' : '<span class="pill unrouted">Draft</span>');

// --- The Source orders tab ---
export function sourceOrdersTab(v: View): string {
  const so = v.sourceOrders ?? emptySourceOrders();
  const project = (id: string) => (v.giftProjects ?? []).find((g) => g.id === id)?.name ?? id;
  if (so.orders.length === 0) {
    const first = so.sources.length === 0 ? "No Sources yet. Open the Sources tab and add the first one, for example General funds." : (v.giftProjects ?? []).length === 0 ? "No projects yet. Make the project on the Projects page, then raise its first Source order here." : "No Source orders yet. Click New Source order, choose the Source and the project, then add the items.";
    return `<div class="card empty">${first}</div>`;
  }
  const rows = [...so.orders].reverse().map((o) => `<tr class="rowlink" data-so="open" data-id="${esc(o.id)}" tabindex="0">
      <td><b class="clip so-name" title="${esc(o.name)}">${esc(o.name)}</b> <span class="muted">${esc(o.id)}</span></td><td>${esc(sourceName(so, o.sourceId))}</td><td class="clip so-proj" title="${esc(project(o.projectId))}">${esc(project(o.projectId))}</td>
      <td>${monthWords(o.period) || `<span class="muted">${esc(shortDate(o.date))}</span>`}</td><td class="num">${o.lines.length}</td><td class="num">${money(orderValue(o), o.currency)}</td><td>${statusPill(o)}</td></tr>`).join("");
  return `<div class="card"><div class="twrap"><table class="ptable tight"><thead><tr><th>Source order</th><th>Source</th><th>Project</th><th>Month</th><th class="num">Items</th><th class="num">Value</th><th>Where it stands</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted">Money is shown for reference only. AMAL Platform keeps no balance for a Source and never moves money.</p></div>`;
}

// --- The Sources tab ---
export function sourcesTab(v: View): string {
  const so = v.sourceOrders ?? emptySourceOrders();
  const used = (id: string) => so.orders.filter((o) => o.sourceId === id).length;
  const rows = so.sources.map((s) => {
    const name = sourceUi.renaming === s.id
      ? `<form class="so-inline" data-so-form="source-rename" data-id="${esc(s.id)}"><label class="sr-only" for="so-rn-${esc(s.id)}">New name for ${esc(s.name)}</label><input id="so-rn-${esc(s.id)}" name="name" value="${esc(s.name)}" required maxlength="80" autocomplete="off"><button type="submit" class="primary">Save</button><button type="button" data-so="rename-cancel">Cancel</button></form>`
      : `<b>${esc(s.name)}</b> <span class="muted">${esc(s.id)}</span>`;
    return `<tr><td>${name}</td><td class="num">${used(s.id)}</td><td>${s.retired ? '<span class="pill done">Retired</span>' : '<span class="pill ready">In use</span>'}</td>
      <td class="so-acts">${sourceUi.renaming === s.id ? "" : `<button type="button" data-so="rename" data-id="${esc(s.id)}">Rename</button> <button type="button" data-so="retire" data-id="${esc(s.id)}" data-retired="${s.retired ? "0" : "1"}">${s.retired ? "Bring back" : "Retire"}</button>`}</td></tr>`;
  }).join("");
  const table = so.sources.length ? `<div class="twrap"><table class="ptable"><thead><tr><th>Source</th><th class="num">Orders</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="empty">No Sources yet. Add the first one below.</p>`;
  return `<div class="card">${table}
    <form class="prp-form prp-row so-add" data-so-form="source-add"><label>New Source ${REQ}<input name="name" required maxlength="80" autocomplete="off" placeholder="For example General funds, Rental income, Zakat pool"></label><button type="submit" class="primary">Add Source</button></form>
    ${sourceUi.open === "" && sourceUi.error ? `<p class="prp-error so-flat" role="alert">${esc(sourceUi.error)}</p>` : ""}
    <p class="muted">A Source is a name only: where the organisation's own money comes from. No balance is kept. A Source is never removed, because its orders point at it; retire it and it is no longer offered for a new order.</p></div>`;
}

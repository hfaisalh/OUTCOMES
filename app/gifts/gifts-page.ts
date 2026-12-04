/**
 * gifts-page.ts
 *
 * What it does: draws the Gifts page (DECISIONS 77): one list, one row for each gift. A gift is a subscription with all its payments, a single payment, a
 * recurring line the CRM did not link, or an excluded payment. A row shows the donor, the item and parts, the plan (paid of planned, units), the dates and plan
 * status, where the gift is allocated, and what needs a look, with the payments inside it to open. Filters, tabs and bulk exclude and restore are as before.
 * The list is compact (DECISIONS 78): one line per gift, with symbols for what a gift is and what needs attention, and a window (giftDetailHtml) that opens
 * on a click and holds everything else: the plan, the units, the dates, the payments and the notes.
 * Who calls it: app/main.ts. Depends on: Modules 4b and 5 and 6, and the helpers in pages.ts. Pure: it takes a View and returns HTML.
 * The pieces: gift-money.ts, gift-payments.ts, gift-data.ts, gift-cells.ts, gift-allocation.ts and gift-detail.ts.
 */

import { arrivalsCard } from "../proposals/arrivals-card";
import { siteChip } from "../shared/site-chip";
import { filterWorkOrders, isFiltering } from "../../modules/01c-crm-connector/filter";
import { lineValue } from "../../modules/01c-crm-connector/work-orders";
import { shortDate, shortDateTime } from "../shared/dates";
import { SYM } from "../shared/symbols";
import { popoverHtml } from "../shared/popover";
import { giftRows, type GiftRow } from "../../modules/04b-commitments/gifts";
import { criteriaFor, esc, filterBar, listBase, MAX_ROWS, workflowPicker, type Filter, type View } from "../shared/pages";
import { money, currencyOf, valueByCurrency } from "./gift-money";
import { GIFT_COLUMNS, GIFT_HIDDEN_DEFAULT, FILTER_COLUMNS, carried, heldByRep, siteOf, columnValue, colFilterOn, listData } from "./gift-data";
import { projectCell, giftIcon, SYMBOL, icon, PLAN_ICON, legacyIcon, heldIcon, kindIcon, statusIcons } from "./gift-cells";
import { giftAllocationKey, stageFor, stagePill, allocationContext } from "./gift-allocation";
import { STAGE_TITLES, type StageResult } from "../../modules/04b-commitments/stage";
import { giftPlace, placeAttrs, type GiftPlace } from "./gift-place";

const TABS: [Filter, string][] = [["all", "All"], ["unrouted", "Unrouted"], ["review", "To review"], ["look", "Needs a look"], ["manual", "Manual"]];

export { shortDate };

// The list itself (the part that is redrawn as you type or tick): the count, the bulk bar, the key to the symbols and the table.
export function giftListHtml(v: View): string {
  const { base, c, rows } = listData(v);
  const shown = rows.slice(0, MAX_ROWS);
  const picked = new Set(v.selected ?? []);
  const where = allocationContext(v);
  const allTicked = shown.length > 0 && shown.every((g) => g.payments.every((w) => picked.has(w.key)));

  // Rule (DECISIONS 214): the bulk bar appears only once something is ticked, so three greyed buttons do not take space all the time.
  const hidden = new Set(v.giftHidden ?? GIFT_HIDDEN_DEFAULT); // Rule (DECISIONS 215): the columns a person has hidden, with Rec. ID and Value hidden to begin with
  const bulk = picked.size === 0 ? "" : `<div class="bulkbar" role="status"><span><b>${picked.size}</b> selected</span>
    <button data-bulk="priority-on" title="Assign and allocate the selected gifts before the others">Make priority</button><button data-bulk="priority-off">Remove priority</button><button data-bulk="exclude">Exclude selected</button><button data-bulk="restore">Restore selected</button><button data-bulk="clear">Clear selection</button></div>`;
  // Rule (DECISIONS 215): each filter that is on is a chip that can be removed on its own, with a count of what is shown and a way to clear them all, so it is never a mystery why a list is short. A chip says its filter in words.
  const itemNames = new Map(base.map((w) => [w.itemId, w.itemName]));
  const chipOf = (key: string, text: string): string => `<button type="button" class="chip" data-action="clear-filter" data-scope="main" data-key="${key}" aria-label="Remove the filter ${esc(text)}">${esc(text)} ${SYM.close}</button>`;
  const on = [
    c.text !== "" ? chipOf("text", `Search: ${c.text}`) : "", c.itemId !== "" ? chipOf("itemId", `Item: ${itemNames.get(c.itemId) ?? c.itemId}`) : "",
    c.kind !== "any" ? chipOf("kind", `Type: ${({ recurring: "Recurring", oneoff: "One-off", custom: "Custom amount" } as Record<string, string>)[c.kind] ?? c.kind}`) : "",
    c.legacy !== "" ? chipOf("legacy", c.legacy === "only" ? "Legacy only" : "No legacy") : "", c.from !== "" ? chipOf("from", `Paid from ${shortDate(c.from)}`) : "", c.to !== "" ? chipOf("to", `Paid to ${shortDate(c.to)}`) : "",
  ].filter((x) => x !== "");
  const colChips = colFilterOn(v).map(([col, vals]) => `<button type="button" class="chip" data-gfclear="${col}" aria-label="Remove the filter ${esc(FILTER_COLUMNS.find(([id]) => id === col)?.[1] ?? col)}: ${esc(vals.join(", "))}">${esc(FILTER_COLUMNS.find(([id]) => id === col)?.[1] ?? col)}: ${esc(vals.length > 2 ? `${vals.slice(0, 2).join(", ")} +${vals.length - 2}` : vals.join(", "))}${SYM.close}</button>`);
  const keyChip = v.giftKeys ? `<button type="button" class="chip" data-gkclear="1" aria-label="Remove the filter ${esc(v.giftKeys.label)}">${esc(v.giftKeys.label)} ${SYM.close}</button>` : "";
  if (keyChip) colChips.unshift(keyChip);
  const anyFilter = isFiltering(c) || colChips.length > 0;
  const chips = anyFilter ? `<span class="muted">Showing ${rows.length} gift${rows.length === 1 ? "" : "s"} from ${filterWorkOrders(base, c).length} of ${base.length} payments</span>${on.join("")}${colChips.join("")}<button type="button" class="linkish" data-action="clear-filters" data-scope="main">Clear all</button>` : "";
  const note = rows.length > MAX_ROWS ? `<p class="muted">Only the first ${MAX_ROWS} are drawn. Narrow the list with the filter boxes.</p>` : "";
  // The values of the open column, each with how many gifts it holds, from the gifts the other filters leave.
  const openCol = FILTER_COLUMNS.find(([id]) => id === v.giftFiltOpen);
  const valuePanel = (() => {
    if (!openCol) return "";
    const others = listData(v, true, openCol[0]);
    const whereAll = allocationContext(v);
    const tally = new Map<string, number>();
    for (const r of others.rows) { const val = columnValue(openCol[0], r, v, whereAll); tally.set(val, (tally.get(val) ?? 0) + 1); }
    const chosen = new Set((v.giftColFilters ?? {})[openCol[0]] ?? []);
    for (const val of chosen) if (!tally.has(val)) tally.set(val, 0);
    const list = [...tally].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
    return popoverHtml({ title: openCol[1], items: list.map(([val, n]) => ({ label: val, count: n, attrs: `data-gfv="${openCol[0]}" value="${esc(val)}"`, checked: chosen.has(val) })), clearAttrs: `data-gfclear="${openCol[0]}"`, doneAttrs: `data-gfilt=""` });
  })();
  const colPick = v.giftColsOpen ? popoverHtml({ title: "Columns", items: GIFT_COLUMNS.map(([id, label]) => ({ label, attrs: `data-gcol="${id}"`, checked: !hidden.has(id) })), clearAttrs: `data-gcols="reset"`, clearLabel: "Usual columns", doneAttrs: `data-gcols="toggle"` }) : "";
  if (base.length === 0) return `<div class="empty">No gifts here yet.<br><button type="button" class="primary" data-page="data-feed">Bring gifts in</button></div>`;
  // Rule (DECISIONS 214): the key of symbols sits in a disclosure, so the list starts higher. Every symbol also has its own tooltip.
  const key = `<details class="more keydet"><summary>What the symbols mean</summary><p class="keyline muted" role="note" aria-label="Key to the symbols">${SYMBOL.recurring} recurring &nbsp; ${SYMBOL.one} one payment &nbsp; ${SYMBOL.manual} allocate manually &nbsp; ${SYMBOL.waiting} waiting for allocation &nbsp; ${SYMBOL.ok} ready &nbsp; ${SYMBOL.look} needs a look &nbsp; ${SYMBOL.review} held for review &nbsp; ${SYMBOL.unrouted} unrouted &nbsp; ${SYMBOL.excluded} excluded.</p></details><p class="muted small">Click a row for its details.</p>`;

  // Rule: the plan column is the short form: paid/planned for a subscription, the months covered for a single payment.
  const planCell = (g: GiftRow): string => {
    if (g.kind === "excluded") return "";
    if (g.kind === "one_off") return g.periodCount > 1 ? `${g.periodCount}/${g.periodCount}` : ""; // a payment for a whole plan is all paid: 12/12
    const pct = g.planned ? Math.min(100, Math.round((g.paid / g.planned) * 100)) : 0;
    return `${g.paid}/${g.planned ?? "\u221E"}${g.planned ? `<div class="bar"><span style="width:${pct}%"></span></div>` : ""}`;
  };
  const allocCell = (g: GiftRow): string => {
    const a = where(g);
    // Rule (DECISIONS 184): Allocated to is the beneficiary (or the outcome). The partner is Assigned to, in its own column.
    if (a.state === "allocated") return `<span title="${esc(a.who)} ${esc(a.ref ?? "")}">${esc(a.who)} <span class="muted">${esc(a.ref ?? "")}</span></span>`;
    if (a.state === "manual") return icon("manual", SYMBOL.manual, `Allocate manually. ${a.why}`);
    if (a.state === "waiting") return a.why.startsWith("Plan paused") ? icon("muted", PLAN_ICON["paused"]![0], a.why) : icon("warn", SYMBOL.waiting, a.why ? `Waiting for allocation. ${a.why}` : "Waiting for allocation");
    return a.state === "none" ? `<span class="muted" title="${esc(a.why)}">\u2013</span>` : "";
  };

  const assignedCell = (g: GiftRow): string => { const a = where(g); return a.partner ? `<span title="Assigned to ${esc(a.partner)}">${esc(a.partner)}</span>` : `<span class="muted">\u2013</span>`; };

  // Rule (DECISIONS 401): two gifts of one donor and item read the same in the list, so each of them also shows what one payment is.
  const same = (g: GiftRow): string => `${g.supporterId}|${g.itemName}`;
  const seen = new Map<string, number>();
  for (const g of rows) seen.set(same(g), (seen.get(same(g)) ?? 0) + 1);
  const eachAmount = (g: GiftRow): string => {
    const w = g.payments[0];
    return (seen.get(same(g)) ?? 0) > 1 && w ? ` <span class="muted">${money(lineValue(w), currencyOf(g))}</span>` : "";
  };

  const row = (g: GiftRow): string => {
    const first = g.payments[0];
    const place = giftPlace(v, g, where(g)); // where the gift is worked on now, if anywhere (DECISIONS 512)
    const ticked = g.payments.length > 0 && g.payments.every((w) => picked.has(w.key));
    const paid = g.kind === "excluded" ? (g.payments[0]?.paidDate ?? "").slice(0, 10) : g.lastPaid || g.firstPaid;
    const reason = g.kind === "excluded" ? g.payments[0]?.exclusion?.reason ?? "" : "";
    const cells: [string, string][] = [
      ["select", `<td><input type="checkbox" data-sel-gift="${esc(g.key)}" data-keys="${esc(g.payments.map((w) => w.key).join(" "))}" title="Tick every payment of this gift" aria-label="Select this gift"${ticked ? " checked" : ""}></td>`],
      ["kind", `<td class="c"><span class="kindcell">${kindIcon(g)}${carried(g) ? legacyIcon : ""}${heldByRep(g) ? heldIcon(g) : ""}</span></td>`],
      ["recid", `<td class="num muted">${g.kind === "recurring" ? esc(g.key) : ""}</td>`],
      ["site", `<td class="c">${siteChip(siteOf(g), g.payments[0]?.currency)}</td>`],
      ["donor", `<td class="clip" title="${esc(g.supporterName)} ${esc(g.supporterId)}">${esc(g.supporterName)} <span class="muted">${esc(g.supporterId)}</span>${g.payments[0]?.upstream ? ' <span class="pill" title="Delegated to you by the organisation that funds you as its super partner. Its donor stays with that organisation.">Delegated to you</span>' : ""}</td>`], // Rule (DECISIONS 443): a gift handed over by a funding organisation says so in the list
      ["item", `<td class="clip" title="${esc(g.itemName)}">${giftIcon(v, g)} ${esc(g.itemName)}${g.parts > 1 ? ` <span class="muted">\u00D7${g.parts}</span>` : ""}${eachAmount(g)}${g.unrouted && first ? ` ${workflowPicker(v, first.itemId)}` : ""}</td>`],
      ["project", `<td class="clip" title="${esc([g.projectName, first?.cause ? `Cause: ${first.cause}` : ""].filter((x) => x !== "").join(". "))}">${projectCell(g.projectName, first?.cause ?? "")}</td>`],
      ["origin", `<td class="c">${carried(g) ? legacyIcon : ""}</td>`],
      ["money", `<td class="c">${heldByRep(g) ? heldIcon(g) : ""}</td>`],
      ["plan", `<td class="num">${planCell(g)}</td>`],
      ["value", `<td class="num muted" title="Total of its payments, for reference">${money(g.payments.reduce((t, w) => t + (Number.isFinite(lineValue(w)) ? lineValue(w) : 0), 0), currencyOf(g))}</td>`],
      ["paid", `<td class="num" title="${esc(paid)}">${esc(shortDate(paid))}</td>`],
      ["next", `<td class="num muted" title="${esc(g.nextDue)}">${esc(shortDate(g.nextDue))}</td>`],
      ["stage", `<td class="clip">${stageLink(stageFor(v, g, where(g)), place)}</td>`],
      ["assigned", `<td class="clip">${assignedCell(g)}</td>`],
      ["alloc", `<td class="clip">${allocCell(g)}</td>`],
      ["status", `<td class="c st">${statusIcons(g)}${g.kind === "excluded" && first ? `<button data-excl="${esc(first.key)}" data-excl-action="restore" title="${esc(reason || "Excluded")}">Restore</button>` : ""}</td>`],
    ];
    // Rule (DECISIONS 512): in a list opened from the Dashboard or a proposal, a row goes to where the gift is worked on; a gift with no such place opens its details, as every row does on the plain list.
    // A row that needs a person has a short amber edge, and a ticked row is shaded. The icons in its Status cell say why, so the edge is never the only signal.
    const attn = g.kind !== "excluded" && (g.needsLook || g.inReview || g.unrouted);
    return `<tr class="grow${g.kind === "excluded" ? " off" : ""}${attn ? " attn" : ""}${ticked ? " sel" : ""}" ${v.giftKeys && place ? `${placeAttrs(place)} title="${esc(place.label)}"` : `data-gift-open="${esc(g.key)}" title="Open the details"`} tabindex="0">${cells.filter(([id]) => !hidden.has(id)).map(([, html]) => html).join("")}</tr>`;
  };
  // A sortable heading is a button, and says which way it is sorted for a screen reader (aria-sort).
  const sort = v.giftSort;
  // A heading that can be filtered by value carries a small funnel button, filled when a value is chosen in it and pressed while its list is open.
  const funnel = (id: string): string => (FILTER_COLUMNS.some(([c0]) => c0 === id) ? `<button type="button" class="fbtn${(v.giftColFilters?.[id] ?? []).length ? " on" : ""}" data-gfilt="${id}" aria-pressed="${v.giftFiltOpen === id ? "true" : "false"}" aria-label="Filter ${esc(FILTER_COLUMNS.find(([c0]) => c0 === id)?.[1] ?? id)} by its values" title="Filter by value">${SYM.funnel}</button>` : "");
  const th = (id: string, label: string, cls = ""): string => `<th${cls ? ` class="${cls}"` : ""} aria-sort="${sort?.key === id ? (sort.dir === "desc" ? "descending" : "ascending") : "none"}"><button type="button" class="sortbtn" data-gsort="${id}">${label}${sort?.key === id ? (sort.dir === "desc" ? SYM.sortDown : SYM.sortUp) : ""}</button>${funnel(id)}</th>`;
  const heads: [string, string][] = [
    ["select", `<th><input type="checkbox" data-selall="main" title="Tick all shown" aria-label="Select all shown"${allTicked ? " checked" : ""}></th>`], ["kind", `<th><span class="sr-only">Type and warnings</span></th>`], ["recid", "<th>Rec. ID</th>"],
    ["site", `<th class="c">Site${funnel("site")}</th>`], ["donor", th("donor", "Donor")], ["item", th("item", "Item")], ["project", th("project", "Project")], ["origin", `<th class="c">Old site${funnel("origin")}</th>`], ["money", `<th class="c">Money${funnel("money")}</th>`], ["plan", th("plan", "Plan", "num")], ["value", th("value", "Value", "num")], ["paid", th("paid", "Paid", "num")], ["next", th("next", "Next", "num")],
    ["stage", `<th>Stage${funnel("stage")}</th>`], ["assigned", `<th>Assigned to${funnel("assigned")}</th>`], ["alloc", `<th>Allocated to${funnel("alloc")}</th>`], ["status", "<th>Status</th>"],
  ];
  const tools = `<div class="listtools withkey"><div class="chips">${chips}</div><div class="toolbtns"><button type="button" class="chipbtn" data-gcols="toggle" aria-expanded="${v.giftColsOpen ? "true" : "false"}">${SYM.columns} Columns</button>${key}</div></div>${colPick}${valuePanel}`;
  return `${bulk}${note}${tools}${rows.length === 0 ? `<div class="empty">No gifts match the filters.<br><button type="button" data-action="clear-filters" data-scope="main">Clear the filters</button></div>` : `<div class="tablewrap"><table class="giftlist"><thead><tr>${heads.filter(([id]) => !hidden.has(id)).map(([, html]) => html).join("")}</tr></thead><tbody>${shown.map(row).join("")}</tbody></table></div>`}`;
}


export function giftMetricsHtml(v: View): string {
  const { rows } = listData(v, false);
  const where = allocationContext(v);
  const payments = rows.flatMap((g) => g.payments);
  const value = valueByCurrency(payments);
  const count = (f: (g: GiftRow) => boolean) => rows.filter(f).length;
  const waiting = count((g) => where(g).state === "waiting");
  const review = count((g) => g.needsLook || g.inReview || g.unrouted);
  const recurring = count((g) => g.kind === "recurring" || g.kind === "unlinked");
  const status = (st: string) => count((g) => g.planStatus === st);
  const small = (n: number, label: string) => `<span class="sm"><b>${n}</b> ${label}</span>`;
  // Rule (DECISIONS 215): five tiles of one shape: the number, what it counts, and a line of detail under it. Recurring and one-off are the detail of Gifts, the three stopped plan statuses are one tile, and everything that
  // needs a person (a look, a review or a workflow) is Review. A tile that needs action is amber.
  const stopped = status("cancelled") + status("paused") + status("completed");
  // Rule (DECISIONS 216): a tile that counts a group of gifts is a button that shows just that group (and says it is pressed), so the page's summary is also its quickest way to the gifts that need a person.
  const tile = (filter: string, cls: string, inner: string): string => `<button type="button" class="metric tile${cls}" data-filter="${filter}" aria-pressed="${v.filter === filter ? "true" : "false"}">${inner}</button>`;
  return `${tile("all", "", `<b>${rows.length}</b><span>Gifts</span><div class="smrow">${small(recurring, "recurring")}${small(count((g) => g.kind === "one_off"), "one payments")}</div>`)}
    <div class="metric" title="${esc(value.title)}"><b>${esc(value.text)}</b><span>Value</span><div class="smrow">${small(payments.length, "payments")}</div></div>
    ${tile("waiting", waiting ? " warn" : "", `<b>${waiting}</b><span>Unallocated</span><div class="smrow">${small(count((g) => where(g).state === "allocated"), "allocated")}${small(count((g) => where(g).state === "manual"), "manual")}${small(count((g) => where(g).state === "none"), "need none")}</div>`)}
    ${tile("stopped", "", `<b>${stopped}</b><span>Plans stopped</span><div class="smrow">${small(status("cancelled"), "cancelled")}${small(status("paused"), "paused")}${small(status("completed"), "completed")}</div>`)}
    ${tile("attention", review ? " warn" : "", `<b>${review}</b><span>Review</span><div class="smrow">${small(count((g) => g.unrouted), "unrouted")}${small(count((g) => g.inReview), "held")}${small(count((g) => g.needsLook), "a look")}</div>`)}`;
}

// The number of gifts behind each tab, under the search filters (DECISIONS 216), so a tab says what is in it before it is chosen.
function tabCounts(v: View): Record<string, number> {
  const live = filterWorkOrders(v.workOrders.filter((w) => w.status !== "excluded"), criteriaFor(v, "main"));
  const rows = giftRows(live, v.workOrders, new Set(v.review.map((r) => r.key)));
  return { all: rows.length, unrouted: rows.filter((g) => g.unrouted).length, review: rows.filter((g) => g.inReview).length, look: rows.filter((g) => g.needsLook).length, manual: rows.filter((g) => g.manual !== "").length, excluded: v.workOrders.filter((w) => w.status === "excluded").length };
}

export function giftsPage(v: View): string {
  const counts = tabCounts(v);
  const tab = (id: Filter, label: string) => `<button data-filter="${id}" class="${v.filter === id ? "on" : ""}" aria-pressed="${v.filter === id ? "true" : "false"}">${label} <span class="cnt">${counts[id] ?? 0}</span></button>`;
  const base = listBase(v, "main");
  return `
    <div class="pagehead"><h1>Gifts</h1><span class="muted pickup">${v.live && v.run?.ok ? `Last pick-up ${esc(shortDateTime(v.run.at))} UTC. ` : ""}Gifts come in under <a data-page="data-feed">Data</a>${v.live ? "" : ", where the demo can be refreshed and your own files loaded"}.</span></div>
    <p class="sub">Every gift from the CRM that needs feedback. A subscription is one row, a single payment is one row. ${v.giftKeys ? "Click a row to go to where that gift is worked on now." : "Click a row for its payments, or its Stage to go to where it is worked on."}</p>
    ${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    ${arrivalsCard(v)}
    <div class="metrics" data-list="main-metrics">${giftMetricsHtml(v)}</div>
    <div class="tabrow"><div class="tabs">${TABS.map(([id, label]) => tab(id, label)).join("")}${tab("excluded", "Excluded")}</div>
</div>
    ${filterBar(v, "main", base)}<div class="card" data-list="main">${giftListHtml(v)}</div>
    ${v.review.length ? `<div class="card"><h2>Held for review</h2><p class="muted">These changed in the CRM after the work order was made. Nothing was changed automatically.</p><table><tbody>${v.review.map((r) => `<tr><td>${esc(r.key)}</td><td>${esc(r.message)}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
}


// The gifts the ticked payments belong to, as assignment keys (DECISIONS 288). A recurring gift is one assignment, so its payments give one key; an excluded payment gives none.
// Rule (DECISIONS 512): the Stage pill is a button when the gift is worked on somewhere: it goes there. Its tooltip says where, after the reason for the stage.
const stageLink = (r: StageResult, place: GiftPlace | null): string => (r.stage === null || !place ? stagePill(r) : `<button type="button" class="pill stage st-${r.stage} golink" ${placeAttrs(place)} title="${esc(`${r.note || STAGE_TITLES[r.stage]}. ${place.label}`)}">${esc(STAGE_TITLES[r.stage])}</button>`);

export function giftKeysOfPayments(v: View, paymentKeys: readonly string[]): string[] {
  const ticked = new Set(paymentKeys);
  const keys = giftRows(v.workOrders, v.workOrders, new Set(v.review.map((r) => r.key))).filter((g) => g.kind !== "excluded" && g.payments.some((w) => ticked.has(w.key))).map(giftAllocationKey).filter((k) => k !== "");
  return [...new Set(keys)];
}

// --- Names other files import from here (kept so they do not change) ---
export { GIFT_COLUMNS, GIFT_HIDDEN_DEFAULT, shownGiftKeys } from "./gift-data";
export { icon, SYMBOL } from "./gift-cells";
export { valueByCurrency } from "./gift-money";
export { giftDetailHtml } from "./gift-detail";

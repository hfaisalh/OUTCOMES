/**
 * gift-data.ts
 *
 * What it does: the data behind the Gifts list: the columns a person may hide and filter by (DECISIONS 215), sorting, the value of each column for a gift, the filters, and the keys of the gifts shown now.
 * Who calls it: app/gifts/gifts-page.ts, app/state.ts and app/session/lists.ts (through gifts-page.ts).
 * Depends on: app/gifts/gift-allocation.ts, gift-cells.ts and the rules in modules/04b-commitments.
 */

import { filterWorkOrders } from "../../modules/01c-crm-connector/filter";
import { lineValue } from "../../modules/01c-crm-connector/work-orders";
import { shortDate } from "../shared/dates";
import { giftRows, type GiftRow } from "../../modules/04b-commitments/gifts";
import { STAGE_TITLES } from "../../modules/04b-commitments/stage";
import { criteriaFor, listBase, MAX_ROWS, type View } from "../shared/pages";
import { money, currencyOf } from "./gift-money";
import { giftAllocationKey, stageFor, allocationContext } from "./gift-allocation";

// Everything the list needs, worked out once: the gifts after the filters, and where each is allocated.
// The columns a person may hide (DECISIONS 215). The tick box, the type icon, Donor, Item and Status always show.
export const GIFT_COLUMNS: [string, string][] = [["recid", "Rec. ID"], ["site", "Site"], ["project", "Project"], ["origin", "Old site"], ["money", "Money"], ["plan", "Plan"], ["value", "Value"], ["paid", "Paid"], ["next", "Next"], ["stage", "Stage"], ["assigned", "Assigned to"], ["alloc", "Allocated to"]];
export const GIFT_HIDDEN_DEFAULT = ["recid", "value", "origin", "money"]; // the Old site column is off by default: the icon beside the gift says it, and the column is there to filter by (DECISIONS 266)

// Rule (DECISIONS 214): a click on a heading sorts the list by it, a second click reverses it. Empty values go last in either direction. Without a choice the list keeps its own order.
const giftValue = (g: GiftRow): number => g.payments.reduce((t, w) => t + (Number.isFinite(lineValue(w)) ? lineValue(w) : 0), 0);
const SORT_KEYS: Record<string, (g: GiftRow) => string | number> = {
  donor: (g) => g.supporterName.toLowerCase(), item: (g) => g.itemName.toLowerCase(), project: (g) => g.projectName.toLowerCase(),
  plan: (g) => (g.planned ? g.paid / g.planned : g.kind === "one_off" ? g.periodCount : -1), value: giftValue,
  paid: (g) => (g.kind === "excluded" ? (g.payments[0]?.paidDate ?? "").slice(0, 10) : g.lastPaid || g.firstPaid), next: (g) => g.nextDue,
};
export function sortGifts(rows: GiftRow[], sort: { key: string; dir: "asc" | "desc" } | undefined): GiftRow[] {
  const val = sort ? SORT_KEYS[sort.key] : undefined;
  if (!sort || !val) return rows;
  const sign = sort.dir === "desc" ? -1 : 1;
  const empty = (x: string | number): boolean => x === "" || x === undefined;
  return [...rows].sort((x, y) => { const a = val(x), b = val(y); if (empty(a) || empty(b)) return Number(empty(a)) - Number(empty(b)); return (a < b ? -1 : a > b ? 1 : 0) * sign; });
}

// Rule (DECISIONS 217): a column can be filtered by the values in it. A person ticks the values to keep (Project, Plan status, Stage, Assigned to, Allocation), and a gift stays when its value in each filtered column is one of the ticked.
// Within a column the ticked values are alternatives (this or that), and across columns they all apply (and). The list of values in a column is counted from the gifts the other filters leave, so no value is offered that would give nothing.
export const FILTER_COLUMNS: [string, string][] = [["site", "Site"], ["origin", "Old site"], ["money", "Money"], ["project", "Project"], ["plan", "Plan status"], ["stage", "Stage"], ["assigned", "Assigned to"], ["alloc", "Allocation"]];
const ALLOC_LABEL: Record<string, string> = { allocated: "Allocated", waiting: "Waiting for allocation", manual: "Allocate manually", none: "Not allocated", "n/a": "Not needed" };
// One question only (DECISIONS 264, 265): was the gift's plan carried over from the old website? How it is paid is the Plan column's business, so a single payment is simply "Not carried over".
export const carried = (g: GiftRow): boolean => g.payments.some((w) => w.carriedOver === true);
// Rule (DECISIONS 268, 269): the top says how many payments we HOLD ("5 of ∞"); the Instalment column says the CRM's own number for each ("19 of ∞"). They differ when the plan began before our data. Then one line says why, and, when the old site's payments were found (the Legacy donations file), says how many, from when to when, and whether the numbers add up.
export function instalmentNote(g: GiftRow): string {
  const nums = g.payments.filter((w) => w.legacyUpload !== true).map((w) => Number(w.instalmentNumber)).filter((n) => Number.isInteger(n) && n > 0);
  const prior = [...g.payments].reverse().map((w) => w.prior).find((x) => x !== undefined);
  if (prior?.match === "ambiguous") return `<div class="muted instnote">Earlier payments may be on the old site, but this donor has another plan of the same amount, so they are not matched.</div>`;
  if (nums.length === 0) return "";
  const first = Math.min(...nums), latest = Math.max(...nums);
  if (prior?.match === "found") {
    const found = `${prior.count} earlier payment${prior.count === 1 ? "" : "s"} found on the old site (${shortDate(prior.first)} to ${shortDate(prior.last)}, ${money(prior.total, currencyOf(g))})`;
    // How far the CRM's own numbering is from held + found. One more found than numbered is the opening order, which the CRM does not always number: that is explained, not a worry. Any other difference is said as it is.
    const gap = g.paid + prior.count - latest;
    const why = gap === 0 ? "" : gap === 1 && prior.opening ? " It includes the order the plan started from, which the CRM does not number." : ` The CRM numbers the latest instalment ${latest}, so the counts differ by ${Math.abs(gap)}.`;
    return `<div class="muted instnote">${first > 1 ? `Latest is instalment ${latest}: ` : ""}${found}.${why}</div>`;
  }
  if (first <= 1) return "";
  const why = carried(g) ? `${first - 1} earlier instalment${first === 2 ? "" : "s"} paid on the old site, not counted here` : "the earlier instalments are not in our data";
  return `<div class="muted instnote">Latest is instalment ${latest}: ${why}.</div>`;
}

export const LEGACY_TEXT = "Carried over from the old site. Check the item the migration chose is right.";
const originOf = (g: GiftRow): string => (carried(g) ? "Carried over" : "Not carried over");

// Rule (DECISIONS 464): a gift is held by a rep while any of its payments is. It counts as received and never blocks anything.
export const heldByRep = (g: GiftRow): boolean => g.payments.some((w) => w.heldByRep === true);
export const repOf = (g: GiftRow): string => g.payments.find((w) => w.heldByRep === true)?.repName ?? "";
export const heldText = (g: GiftRow): string => `Held by ${repOf(g) || "a rep"}, not banked yet. It counts as received, so the work goes ahead.`;
const moneyOf = (g: GiftRow): string => (heldByRep(g) ? "Held by a rep" : "Received");

// The country code of a gift (DECISIONS 261), from its first payment. "" when the feed gave none.
export const siteOf = (g: GiftRow): string => g.payments[0]?.site ?? "";

export function columnValue(col: string, g: GiftRow, v: View, where: ReturnType<typeof allocationContext>): string {
  if (col === "site") return siteOf(g) || "No site";
  if (col === "origin") return originOf(g);
  if (col === "money") return moneyOf(g);
  if (col === "project") return g.projectName || "No project";
  if (col === "plan") return g.kind === "one_off" ? "One payment" : g.kind === "excluded" ? "Excluded" : g.planStatus || "No status";
  const a = where(g);
  if (col === "stage") { const st = stageFor(v, g, a).stage; return st === null ? "No stage" : STAGE_TITLES[st]; }
  if (col === "assigned") return a.partner || "Not assigned";
  if (col === "alloc") return ALLOC_LABEL[a.state] ?? a.state;
  return "";
}
export const colFilterOn = (v: View): [string, string[]][] => Object.entries(v.giftColFilters ?? {}).filter(([, vals]) => vals.length > 0);

// Rule (DECISIONS 216): the tiles count what the search filters leave, whatever the tab, so they stay the same when a tile or a tab is chosen and can be used to move between them. The list itself follows the tab.
export function listData(v: View, tab = true, exceptCol = "") {
  const w = tab ? v : { ...v, filter: "all" as const };
  const base = listBase(w, "main");
  const c = criteriaFor(v, "main");
  const payments = filterWorkOrders(base, c);
  let rows = giftRows(payments, v.workOrders, new Set(v.review.map((r) => r.key)));
  // Rule: a click on a Dashboard chart opens the list with just the gifts counted there, until the chip is removed.
  if (v.giftKeys) { const only = new Set(v.giftKeys.keys); rows = rows.filter((r) => only.has(giftAllocationKey(r))); }
  if (w.filter === "look") rows = rows.filter((r) => r.needsLook);
  if (w.filter === "manual") rows = rows.filter((r) => r.manual !== "");
  if (w.filter === "waiting") { const where = allocationContext(v); rows = rows.filter((r) => where(r).state === "waiting"); }
  if (w.filter === "stopped") rows = rows.filter((r) => ["cancelled", "paused", "completed"].includes(r.planStatus));
  if (w.filter === "attention") rows = rows.filter((r) => r.needsLook || r.inReview || r.unrouted);
  if (tab) {
    const filters = colFilterOn(v).filter(([col]) => col !== exceptCol);
    if (filters.length) { const where = allocationContext(v); rows = rows.filter((r) => filters.every(([col, vals]) => vals.includes(columnValue(col, r, v, where)))); }
  }
  return { base, c, rows: sortGifts(rows, v.giftSort) };
}

// The payment keys of the gifts the list is showing now, for "tick all".
export function shownGiftKeys(v: View): string[] {
  return listData(v).rows.slice(0, MAX_ROWS).flatMap((r) => r.payments.map((w) => w.key));
}

/**
 * flow-open.ts
 *
 * What it does: a click (or Enter, or Space) on a part of the two Dashboard charts opens the Gifts list with only the gifts in that part (DECISIONS 412).
 *   River: a name (how it is paid, a benefit, where it stands), a band between two names, or a benefit named under "Other benefits".
 *   Orders won each month: a month's bar, or a benefit in the legend, for the switches that are on.
 * Who calls it: loaded by app/main.ts. Depends on: the dashboard data (dashboard-data.ts), the orders rule (modules/17-dashboard/orders-pick.ts) and the shell.
 * Data flow: the part clicked -> the same figures worked out again from the View -> the keys of its gifts -> shell.openGifts(label, keys) -> the Gifts list with a chip that removes the filter.
 */

import { ordersPicked } from "../../modules/17-dashboard/orders-pick";
import { shell } from "../shell";
import { dashboardData } from "./dashboard-data";
import { DEFAULT_ORDER_TYPES } from "./orders-card";

// --- Helpers ---
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (m: string): string => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
const PARTS = "[data-flow-node],[data-flow-link],[data-flow-other],[data-mb-month],[data-mb-series]";

// --- Open the gifts of one part ---
function open(el: HTMLElement): void {
  const v = shell.view();
  const d = dashboardData(v);
  const ds = el.dataset;
  // The river: the figures of the measure on screen (value or gifts), so the click matches what was drawn.
  const f = v.flowBy === "gifts" ? d.river : d.riverValue.flow;
  if (ds.flowNode !== undefined) { const n = f.nodes[Number(ds.flowNode)]; if (n) shell.openGifts(n.label, n.keys); return; }
  if (ds.flowLink !== undefined) { const l = f.links[Number(ds.flowLink)]; if (l) shell.openGifts(`${f.nodes[l.from]?.label} to ${f.nodes[l.to]?.label}`, l.keys); return; }
  if (ds.flowOther !== undefined) { const o = f.other[Number(ds.flowOther)]; if (o) shell.openGifts(o.label, o.keys); return; }
  // Orders won each month: a month, or a benefit across the twelve months.
  const chosen = v.orderTypes ?? DEFAULT_ORDER_TYPES;
  const pick = ds.mbMonth !== undefined ? { month: ds.mbMonth } : { benefit: ds.mbSeries ?? "" };
  const keys = ordersPicked(d.orders, d.today, chosen, pick).map((i) => d.orderKeys[i] ?? "").filter((k) => k !== "");
  const what = chosen.includes("ongoing") ? "payments" : "orders";
  shell.openGifts(ds.mbMonth !== undefined ? `Gifts with ${what} in ${monthName(ds.mbMonth)}` : `${ds.mbSeries}, ${what} in the last 12 months`, keys);
}

// --- Events ---
document.addEventListener("click", (e) => { const b = (e.target as Element).closest?.(PARTS) as HTMLElement | null; if (b) open(b); });
document.addEventListener("keydown", (e) => {
  const b = (e.target as Element).closest?.("[data-mb-month],[data-mb-series]") as HTMLElement | null; // the river's names are buttons, which already click on Enter and Space
  if (b && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(b); }
});

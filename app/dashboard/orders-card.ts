/**
 * orders-card.ts
 *
 * What it does: the "Orders won each month" card of the Dashboard: three switches (new recurring, new one-off, ongoing payments), how the last month compares, and the monthly bars (DECISIONS 409).
 * Who calls it: dashboard-page.ts. Depends on: the order figures (modules/17-dashboard/orders.ts, flow.ts) and month-bars.ts. Pure: entries and the chosen types in, HTML out.
 * Data flow: a click on a switch is handled in app/events/dashboard-events.ts and the page is drawn again.
 */

import { monthStack } from "../../modules/17-dashboard/flow";
import { orderHealth, ORDER_TYPES, type OrderEntry, type OrderType } from "../../modules/17-dashboard/orders";
import { monthBars } from "./month-bars";
import { esc } from "../shared/pages";

export const DEFAULT_ORDER_TYPES: OrderType[] = ["recurring", "oneoff"];
const NAMES: Record<OrderType, string> = { recurring: "New recurring", oneoff: "New one-off", ongoing: "Ongoing payments" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const n = (x: number): string => x.toLocaleString("en-GB");

export function ordersCard(entries: OrderEntry[], today: string, chosen: readonly string[] = DEFAULT_ORDER_TYPES): string {
  const on = ORDER_TYPES.filter((t) => chosen.includes(t));
  const shown = entries.filter((e) => on.includes(e.type));
  const year = today.slice(0, 4);
  const chips = ORDER_TYPES.map((t) => `<button type="button" data-order-type="${t}" class="${on.includes(t) ? "on" : ""}" aria-pressed="${on.includes(t)}">${NAMES[t]} <span class="cnt">${n(entries.filter((e) => e.type === t && e.day.startsWith(year)).length)}</span></button>`).join("");
  const h = orderHealth(shown, today);
  const what = on.includes("ongoing") ? "payments" : "orders";
  const change = h.change === null ? "nothing to compare with yet" : h.change === 0 ? "the same as the 3 months before" : `${h.change > 0 ? "&#9650; up" : "&#9660; down"} ${Math.abs(h.change)}% on the 3 months before`;
  const tone = h.change === null || h.change === 0 ? "" : h.change > 0 ? " up" : " down";
  const figures = `<div class="ord-figs"><div><b>${n(h.count)}</b><span>${what} in ${MONTHS[Number(h.month.slice(5)) - 1]}</span></div>
    <div><b>${n(h.average)}</b><span>average of the 3 months before</span></div>
    <div class="ord-change${tone}"><span>${change}</span></div></div>`;
  return `<div class="tabs ord-chips" role="group" aria-label="What to count">${chips}</div>${figures}${monthBars(monthStack(shown, today))}
    <p class="muted dash-note">${esc("A new order is a one-off gift, or the first payment of a recurring one. Plans already running when the data begins count as ongoing.")}</p>`;
}

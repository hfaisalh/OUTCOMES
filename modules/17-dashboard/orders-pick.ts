/**
 * orders-pick.ts
 *
 * What it does: finds the gifts behind one part of the "Orders won each month" chart (DECISIONS 412): one month's bar, or one benefit in the legend, for the switches that are on.
 * Who calls it: app/dashboard/flow-open.ts and the tests. Depends on: flow.ts (the months and the largest benefits, worked out the same way as the bars). Pure.
 * Data flow: the order entries, today, the switches and the part clicked in; the positions of the gifts (no repeats) out.
 *
 * Rule: the same months and the same named benefits as the bars, so a click opens exactly the gifts the bar counted. "Other benefits" is every benefit not named.
 */

import { lastMonths, OTHER_BENEFITS, topNames } from "./flow";
import type { OrderEntry } from "./orders";

export interface OrdersPick { month?: string; benefit?: string } // month as yyyy-mm

export function ordersPicked(entries: OrderEntry[], today: string, chosen: readonly string[], pick: OrdersPick, back = 12, keep = 4): number[] {
  const months = lastMonths(today, back);
  const inside = entries.filter((e) => chosen.includes(e.type) && months.includes(e.day.slice(0, 7)));
  const top = topNames(inside.map((e) => e.benefit), keep);
  const hit = inside.filter((e) =>
    (pick.month === undefined || e.day.slice(0, 7) === pick.month) &&
    (pick.benefit === undefined || (pick.benefit === OTHER_BENEFITS ? !top.has(e.benefit) : e.benefit === pick.benefit)));
  return [...new Set(hit.map((e) => e.gift))];
}

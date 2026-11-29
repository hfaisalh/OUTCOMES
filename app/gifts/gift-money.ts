/**
 * gift-money.ts
 *
 * What it does: how a gift's money is shown (DECISIONS 95, 96, 270): whole amounts have no decimals, others keep two, each with its currency symbol, and the value of the gifts shown is a figure for each currency, never one total of different currencies.
 * Who calls it: app/gifts/gifts-page.ts, gift-payments.ts, gift-data.ts, gift-detail.ts and app/dashboard/dashboard-data.ts.
 * Depends on: the payments of modules/01c-crm-connector/work-orders.ts.
 */

import { lineValue, type WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { type GiftRow } from "../../modules/04b-commitments/gifts";

export const num = (n: number) => String(Math.round(n * 100) / 100);
// Rule: a value is for reference only (OUTCOMES does not manage money). The CRM feed gives no currency, so none is shown.
const SYMBOLS: Record<string, string> = { GBP: "\u00A3", USD: "$", EUR: "\u20AC", CAD: "CA$", AUD: "A$", INR: "\u20B9", PKR: "Rs ", BDT: "\u09F3", AED: "AED ", SAR: "SAR ", ZAR: "R" };
// Rule (DECISIONS 95, 96): whole amounts have no decimals (70), others keep two (17.50). A value is shown with its currency symbol (GBP gives a pound sign), or the code when there is no symbol on file. Blank when the feed gave no currency.
export const money = (n: number, currency = ""): string => (Number.isFinite(n) ? `${SYMBOLS[currency] ?? (currency ? currency + " " : "")}${n.toLocaleString("en-GB", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}` : "");
export const currencyOf = (g: GiftRow): string => g.payments.find((w) => w.currency)?.currency ?? "";

// The tiles above the list (DECISIONS 97): they count what the list below shows, so they change with the tab and the filters.
// Rule (DECISIONS 270): the value of the gifts shown, a figure for each currency, never one total of different currencies (nothing is converted). The currency with the most payments comes first; more than two shows the first two and "+n more", and the tooltip lists them all.
export function valueByCurrency(payments: WorkOrder[]): { text: string; title: string } {
  const by = new Map<string, { total: number; n: number }>();
  for (const w of payments) {
    const c = w.currency ?? "";
    const cur = by.get(c) ?? { total: 0, n: 0 };
    by.set(c, { total: cur.total + (Number.isFinite(lineValue(w)) ? lineValue(w) : 0), n: cur.n + 1 });
  }
  const parts = [...by.entries()].sort((a, b) => b[1].n - a[1].n).map(([c, x]) => money(x.total, c));
  if (parts.length === 0) return { text: money(0), title: "No payments" };
  return { text: parts.length <= 2 ? parts.join(" · ") : `${parts.slice(0, 2).join(" · ")} +${parts.length - 2} more`, title: `Value for reference, by currency: ${parts.join(", ")}` };
}

/**
 * orders.ts
 *
 * What it does: tells orders won from payments that merely arrive on orders already held, and sums up how the last month compares (DECISIONS 409).
 * Who calls it: app/dashboard/dashboard-data.ts and the tests. Depends on: nothing. Pure.
 * Data flow: each gift with its payments in; one entry for every payment out, marked as a new recurring order, a new one-off order or an ongoing payment.
 *
 * Rules:
 * - Rule: a new recurring order is the first payment of a plan. A new one-off order is a one-off gift. Every other payment is ongoing.
 * - Rule: a plan carried over from an old system, or whose first payment held is not its first instalment, was already running: all its payments are ongoing.
 * - Rule: a plan first seen within 35 days of where its source's data begins was already running too, because an earlier payment would not be in the data.
 */

export type OrderType = "recurring" | "oneoff" | "ongoing";
export const ORDER_TYPES: OrderType[] = ["recurring", "oneoff", "ongoing"];
export const SETTLE_DAYS = 35;

export interface OrderPayment { day: string; benefit: string; source: string; carried: boolean; instalment: number | null }
export interface OrderGift { recurring: boolean; oneOff: boolean; payments: OrderPayment[] }
export interface OrderEntry { day: string; benefit: string; type: OrderType; index: number; gift: number }

export function orderEntries(gifts: OrderGift[]): OrderEntry[] {
  const start = new Map<string, string>(); // each source's earliest payment
  for (const g of gifts) for (const p of g.payments) if (p.day !== "" && (start.get(p.source) ?? "9") > p.day) start.set(p.source, p.day);
  const after = (day: string, from: string): boolean => (Date.parse(`${day}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 > SETTLE_DAYS;
  return gifts.flatMap((g, gift) => {
    const sorted = g.payments.map((p, index) => ({ p, index })).filter((x) => x.p.day !== "").sort((a, b) => a.p.day.localeCompare(b.p.day));
    const first = sorted[0]?.p;
    const won = g.recurring && first !== undefined && !g.payments.some((p) => p.carried) && !(first.instalment !== null && first.instalment > 1) && after(first.day, start.get(first.source) ?? first.day);
    return sorted.map(({ p, index }, i): OrderEntry => ({ day: p.day, benefit: p.benefit, index, gift, type: g.oneOff ? "oneoff" : won && i === 0 ? "recurring" : "ongoing" }));
  });
}

export interface OrderHealth { month: string; count: number; average: number; change: number | null }

// The last complete month against the average of the three before it.
export function orderHealth(entries: { day: string }[], today: string): OrderHealth {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
  const month = (back: number): string => new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7);
  const count = (key: string): number => entries.filter((e) => e.day.startsWith(key)).length;
  const last = month(1), now = count(last);
  const average = Math.round((count(month(2)) + count(month(3)) + count(month(4))) / 3);
  return { month: last, count: now, average, change: average === 0 ? null : Math.round(((now - average) / average) * 100) };
}

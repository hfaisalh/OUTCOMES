/**
 * types.ts
 *
 * What it does: the shapes of Source orders (DECISIONS 531): the organisation's Sources (where its own money comes from), its own price list, and the Source orders that start work paid from a Source.
 * Who calls it: every file in modules/39-source-orders, the server and the screens. Depends on: nothing.
 *
 * Words (DECISIONS 531): a Source is where the organisation's own money comes from (income, surplus, rent, pooled donations). It is a name only: no balance is kept.
 * A Source order is the record that starts work paid from a Source, tied to no gift. "Fund" keeps its own meaning: where the money goes.
 */

// --- Sources ---
export interface Source {
  id: string; // SRC-01, never reused
  name: string;
  retired?: true; // no longer offered for a new order. Orders that used it keep its name
}

// --- Lines ---
// "once": delivered and closed (a pump, a food pack). "living": support that runs month by month (a sponsored child): each month's order is the next payment of the same plan.
export type LineKind = "once" | "living";
export interface OrderLine {
  id: string; // L1, L2... within the order
  itemId: string;
  itemName: string;
  kind: LineKind;
  qty: number; // units (once) or beneficiaries (living)
  price: number; // per unit, or per beneficiary for the month, in the order's currency. For reference only
  planId?: string; // living only: the plan this line is a payment of. Kept when the order is copied for the next month
  month?: number; // living only: which payment of the plan this is, from 1
}

// --- The order ---
export type OrderStatus = "draft" | "approved";
export interface SourceOrder {
  id: string; // SO-0001, never reused
  name: string;
  sourceId: string;
  projectId: string; // the project it is for. A project has one origin (gift, funder or Source)
  reportTo: string; // who the report goes to: management, the board, an entity
  date: string; // the day of the order, YYYY-MM-DD
  period: string; // the month it is for, YYYY-MM, "" when it is not monthly
  currency: string;
  ref: string; // a finance reference (a ledger code, a minute number), "" when none
  lines: OrderLine[];
  status: OrderStatus;
  createdAt: string; createdBy: string;
  approvedAt?: string; approvedBy?: string;
  copiedFrom?: string; // the order it was copied from, for a standing programme
}

export interface SourceOrders {
  sources: Source[];
  orders: SourceOrder[];
  counter: number; // the last order number given
  sourceCounter: number; // the last Source number given
  prices: Record<string, number>; // the organisation's own price list: the last price used for each item
}
export const emptySourceOrders = (): SourceOrders => ({ sources: [], orders: [], counter: 0, sourceCounter: 0, prices: {} });

export type Done<T> = { value: T } | { error: string };

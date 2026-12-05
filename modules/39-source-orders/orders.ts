/**
 * orders.ts
 *
 * What it does: a Source order and its lines (DECISIONS 531): raise one, change it while it is a draft, add and take off lines, approve it, copy it for the next month, and remove a draft.
 * Who calls it: actions.ts and the tests. Depends on: types.ts and sources.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: an order names one Source, one project and who the report goes to. It is changed only while it is a draft.
 * - Rule: one approver. Approval fixes the order and releases its work orders (release.ts).
 * - Rule: the price typed on a line is remembered as the organisation's own price for that item, and offered the next time.
 * - Rule: a standing programme has one order a month. Copying an order makes next month's draft; a line of monthly support stays the same plan, one payment further on.
 */

import { sourceOf } from "./sources.js";
import type { Done, LineKind, OrderLine, SourceOrder, SourceOrders } from "./types.js";

const tidy = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const isMonth = (s: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const round2 = (n: number): number => Math.round(n * 100) / 100;

export const orderOf = (so: SourceOrders, id: string): SourceOrder | undefined => so.orders.find((o) => o.id === id);
export const put = (so: SourceOrders, o: SourceOrder): SourceOrders => ({ ...so, orders: so.orders.map((x) => (x.id === o.id ? o : x)) });
export const lineValue = (l: OrderLine): number => round2(l.qty * l.price);
export const orderValue = (o: SourceOrder): number => round2(o.lines.reduce((t, l) => t + lineValue(l), 0));
// The month after a YYYY-MM month.
export const nextMonth = (m: string): string => { const [y, mo] = m.split("-").map(Number) as [number, number]; return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`; };

// --- The details of an order ---
interface Details { name: string; sourceId: string; projectId: string; reportTo: string; date: string; period: string; ref: string }
function readDetails(so: SourceOrders, raw: Record<string, unknown>, projectIds: Set<string>, was?: SourceOrder): Done<Details> {
  const name = tidy(raw["name"], 100), sourceId = tidy(raw["sourceId"], 20), projectId = tidy(raw["projectId"], 120);
  const reportTo = tidy(raw["reportTo"], 100), date = tidy(raw["date"], 10), period = tidy(raw["period"], 7), ref = tidy(raw["ref"], 60);
  if (name === "") return { error: "Give the order a name." };
  const source = sourceOf(so, sourceId);
  if (!source) return { error: "Choose the Source that pays for it." };
  // Rule: a retired Source is not offered for a new order. An order that already has it keeps it.
  if (source.retired && was?.sourceId !== sourceId) return { error: `${source.name} is retired. Choose another Source.` };
  if (!projectIds.has(projectId)) return { error: "Choose the project it is for." };
  if (reportTo === "") return { error: "Say who the report goes to." };
  if (!isDay(date)) return { error: "Give the date of the order as a day." };
  if (period !== "" && !isMonth(period)) return { error: "Give the month as a year and a month." };
  return { value: { name, sourceId, projectId, reportTo, date, period, ref } };
}

export function createOrder(so: SourceOrders, raw: Record<string, unknown>, projectIds: Set<string>, currency: string, by: string, at: string): Done<{ orders: SourceOrders; id: string }> {
  const d = readDetails(so, raw, projectIds);
  if ("error" in d) return d;
  const n = so.counter + 1, id = `SO-${String(n).padStart(4, "0")}`;
  const order: SourceOrder = { id, ...d.value, currency, lines: [], status: "draft", createdAt: at, createdBy: by };
  return { value: { orders: { ...so, orders: [...so.orders, order], counter: n }, id } };
}

// The draft an action may change, or why not.
function draftOf(so: SourceOrders, id: string): Done<SourceOrder> {
  const o = orderOf(so, id);
  if (!o) return { error: "That order was not found." };
  if (o.status !== "draft") return { error: "An approved order is not changed. Raise a new order for anything more." };
  return { value: o };
}

export function editOrder(so: SourceOrders, id: string, raw: Record<string, unknown>, projectIds: Set<string>): Done<SourceOrders> {
  const o = draftOf(so, id);
  if ("error" in o) return o;
  const d = readDetails(so, raw, projectIds, o.value);
  if ("error" in d) return d;
  return { value: put(so, { ...o.value, ...d.value }) };
}

// --- Lines ---
export function addLine(so: SourceOrders, id: string, raw: Record<string, unknown>): Done<SourceOrders> {
  const o = draftOf(so, id);
  if ("error" in o) return o;
  const itemId = tidy(raw["itemId"], 100), itemName = tidy(raw["itemName"], 200) || itemId;
  const kind: LineKind = raw["kind"] === "living" ? "living" : "once";
  const qty = Number(raw["qty"]), price = Number(raw["price"]);
  if (itemId === "") return { error: "Choose an item." };
  if (!Number.isInteger(qty) || qty < 1 || qty > 100000) return { error: "Give how many as a whole number, 1 or more." };
  if (!Number.isFinite(price) || price < 0) return { error: "Give the price as a number, 0 or more." };
  if (o.value.lines.some((l) => l.itemId === itemId)) return { error: `${itemName} is already on this order. Take it off and add it again with the new number.` };
  const n = o.value.lines.reduce((m, l) => Math.max(m, Number(l.id.slice(1)) || 0), 0) + 1;
  const line: OrderLine = { id: `L${n}`, itemId, itemName, kind, qty, price: round2(price), ...(kind === "living" ? { planId: `${o.value.id}-L${n}`, month: 1 } : {}) };
  // Rule: the price typed is the organisation's own price for the item from now on.
  return { value: { ...put(so, { ...o.value, lines: [...o.value.lines, line] }), prices: { ...so.prices, [itemId]: line.price } } };
}

export function dropLine(so: SourceOrders, id: string, lineId: string): Done<SourceOrders> {
  const o = draftOf(so, id);
  if ("error" in o) return o;
  if (!o.value.lines.some((l) => l.id === lineId)) return { error: "That line was not found." };
  return { value: put(so, { ...o.value, lines: o.value.lines.filter((l) => l.id !== lineId) }) };
}

// --- Approval ---
// Rule: one approver. An order with no line cannot be approved: there would be nothing to deliver.
export function approveOrder(so: SourceOrders, id: string, by: string, at: string): Done<{ orders: SourceOrders; order: SourceOrder }> {
  if (orderOf(so, id)?.status === "approved") return { error: "This order is already approved." };
  const o = draftOf(so, id);
  if ("error" in o) return o;
  if (o.value.lines.length === 0) return { error: "Add at least one item before approving." };
  const order: SourceOrder = { ...o.value, status: "approved", approvedAt: at, approvedBy: by };
  return { value: { orders: put(so, order), order } };
}

// --- The next month of a standing programme ---
// Rule: next month's order is a draft with the same Source, project and lines. Monthly support stays the same plan, one payment on. The date moves on by a month.
export function copyOrder(so: SourceOrders, id: string, by: string, at: string): Done<{ orders: SourceOrders; id: string }> {
  const was = orderOf(so, id);
  if (!was) return { error: "That order was not found." };
  if (was.status !== "approved") return { error: "Approve this order first, then copy it for the next month." };
  const source = sourceOf(so, was.sourceId);
  if (source?.retired) return { error: `${source.name} is retired. Raise a new order and choose another Source.` };
  // Rule: one order a month. The latest month of the chain is the one that is copied.
  if (so.orders.some((o) => o.copiedFrom === was.id)) return { error: "Next month's order was already made from this one." };
  const n = so.counter + 1, newId = `SO-${String(n).padStart(4, "0")}`;
  const d = new Date(`${was.date}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1);
  const period = was.period !== "" ? nextMonth(was.period) : "";
  const order: SourceOrder = {
    id: newId, name: was.name, sourceId: was.sourceId, projectId: was.projectId, reportTo: was.reportTo, date: d.toISOString().slice(0, 10), period, currency: was.currency, ref: was.ref,
    lines: was.lines.map((l) => (l.kind === "living" ? { ...l, month: (l.month ?? 1) + 1 } : { ...l })), status: "draft", createdAt: at, createdBy: by, copiedFrom: was.id,
  };
  return { value: { orders: { ...so, orders: [...so.orders, order], counter: n }, id: newId } };
}

// Rule: only a draft is removed. An approved order has work behind it and stays on file.
export function removeDraft(so: SourceOrders, id: string): Done<SourceOrders> {
  if (orderOf(so, id)?.status === "approved") return { error: "An approved order stays on file: its work orders exist." };
  const o = draftOf(so, id);
  if ("error" in o) return o;
  return { value: { ...so, orders: so.orders.filter((x) => x.id !== id) } };
}

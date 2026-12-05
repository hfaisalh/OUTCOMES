/**
 * release.ts
 *
 * What it does: turns an approved Source order into the lines the import makes work orders from (DECISIONS 531), so each item goes to its own workflow exactly as a gift of that item would.
 * Who calls it: actions.ts, and the tests. Depends on: types.ts and the feed line type. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: every line of an approved order releases at once, one work order a line.
 * - Rule: the work order carries the order and its Source, and the project's name, so it is found under its project and is never taken for a gift.
 * - Rule: who the report goes to stands where a donor would: the feedback is written for them. The Source's id stands as the supporter id.
 * - Rule: a line of monthly support is one plan. The first order makes it; each later month's order is the next payment of the same plan, so there is no new assignment and no new batch.
 */

import type { FeedLine } from "../01c-crm-connector/feed.js";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import type { OrderLine, SourceOrder } from "./types.js";

export type SourceTag = NonNullable<WorkOrder["sourceOrder"]>;
export interface SourceRelease { lines: FeedLine[]; extras: Record<string, Partial<WorkOrder>>; text: string }

const addMonths = (day: string, n: number): string => { const d = new Date(`${day}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
// The key of the work order a line makes: the order and the line, so the same line is never made twice.
export const keyOf = (o: SourceOrder, l: OrderLine): string => `${o.id}-${l.id}`;

function feedLine(o: SourceOrder, l: OrderLine, projectName: string): FeedLine {
  const living = l.kind === "living", month = l.month ?? 1;
  return {
    row: 0, lineId: keyOf(o, l), transactionRef: o.id, paidDate: o.date, supporterId: o.sourceId, supporterName: o.reportTo, group: "", supporterKind: "organisation", credits: [],
    channel: "Source order", merchant: "", method: "", itemId: l.itemId, itemName: l.itemName, amount: l.price, lineTotal: Math.round(l.qty * l.price * 100) / 100, currency: o.currency,
    quantity: l.qty, bundleQty: 1, customAmount: false, cause: "", site: "", tribute: "", projectName, periodCount: 0, intention: "",
    subscriptionId: living ? (l.planId ?? keyOf(o, l)) : "", instalmentNumber: living ? String(month) : "",
    prior: null, carriedOver: false, heldByRep: false, repName: "", planStatus: living ? "active" : "", planNextDue: living ? addMonths(o.date, 1) : "", planPaid: living ? month : null,
    instalmentCount: "", needsFeedback: true, legacyUpload: false, orderNo: o.id, source: "source-order",
  };
}

// The lines of an approved order, as the import reads them. `projectName` is the name its project answers to.
export function releaseOrder(o: SourceOrder, projectName: string): SourceRelease {
  const lines = o.lines.map((l) => feedLine(o, l, projectName));
  const tag: SourceTag = { id: o.id, sourceId: o.sourceId };
  const extras: Record<string, Partial<WorkOrder>> = Object.fromEntries(lines.map((fl) => [fl.lineId, { sourceOrder: tag }]));
  const text = `${o.id} approved: ${o.lines.map((l) => `${l.qty} × ${l.itemName}${l.kind === "living" ? `, month ${l.month ?? 1}` : ""}`).join(", ")}.`;
  return { lines, extras, text };
}

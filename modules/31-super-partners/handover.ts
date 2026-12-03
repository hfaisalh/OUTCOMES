/**
 * handover.ts
 *
 * What it does: the handover of gifts to a super partner (DECISIONS 436). It lists what the funding organisation has assigned to the super partner, batch by batch, and turns the gifts the super partner accepts into the lines its own organisation makes work orders from, each tied to the gift it came from.
 * Who calls it: modules/00-platform/super-handler.ts (which reads the two organisations and saves), and the tests. Depends on: the work order, feed line, assignment and confirmation shapes. Pure: no database, no screen.
 * Data flow: the funding organisation's assignments, answers and work orders, and the link, in; the waiting batches, or the lines for the accepted gifts, out.
 *
 * Rules:
 * - Rule: the super partner sees of a gift only what it needs to deliver it: the item, the units, the tribute, the project the donor chose, and whether it is paid once or by plan. Never the donor.
 * - Rule: every payment of an accepted gift becomes one line, keyed by the link and the payment's own key, so a handover done twice makes nothing twice.
 * - Rule: the funding organisation is the supporter of every work order made, as an organisation. A recurring gift stays one plan: its payments share one plan id, with the plan's status, paid count and next due date as the funding organisation holds them.
 * - Rule: the price on the work order is the rate agreed with the super partner for that item, 0 when none is recorded. It is for reference, as every amount is.
 * - Rule: each work order carries where it came from (the link, the organisation, the gift and the payment), so its progress can be reported back to that gift.
 */

import type { FeedLine } from "../01c-crm-connector/feed.js";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { partsOf } from "../01c-crm-connector/work-orders.js";
import type { SuperLink } from "./links.js";

// --- What the handover reads of the funding organisation ---
export interface UpAssignment { key: string; partnerId: string; itemId: string; parts: number; batch?: number }
export interface UpAnswer { key: string; partnerId: string; answer: "confirmed" | "rejected" }
export interface Upstream { orgName: string; assignments: UpAssignment[]; answers: UpAnswer[]; workOrders: WorkOrder[]; sandbox?: boolean } // sandbox: the funding organisation holds invented data only

export interface IncomingGift { key: string; itemId: string; itemName: string; units: number; recurring: boolean; payments: number; tribute: string; projectName: string; state: "waiting" | "confirmed" | "rejected" }
export interface IncomingBatch { link: string; from: string; batch: number; gifts: IncomingGift[] }

// The payments of one gift: every live work order of a plan, or the one work order of a single payment.
const paymentsOf = (key: string, workOrders: WorkOrder[]): WorkOrder[] =>
  workOrders.filter((w) => w.status !== "excluded" && (key.startsWith("sub:") ? w.subscriptionId === key.slice(4) : w.key === key));

// --- What is waiting for the super partner, and what it has already answered, batch by batch ---
export function incomingOf(link: SuperLink, up: Upstream): IncomingBatch[] {
  const batches = new Map<number, IncomingGift[]>();
  for (const a of up.assignments.filter((x) => x.partnerId === link.partnerId)) {
    const pay = paymentsOf(a.key, up.workOrders);
    const first = pay[0];
    if (!first) continue; // nothing live behind it
    const answer = [...up.answers].reverse().find((c) => c.key === a.key && c.partnerId === link.partnerId)?.answer;
    const gift: IncomingGift = { key: a.key, itemId: a.itemId, itemName: first.itemName || a.itemId, units: a.parts, recurring: a.key.startsWith("sub:"), payments: pay.length, tribute: first.tribute ?? "", projectName: first.projectName ?? "", state: answer ?? "waiting" };
    batches.set(a.batch ?? 0, [...(batches.get(a.batch ?? 0) ?? []), gift]);
  }
  return [...batches].sort((x, y) => x[0] - y[0]).map(([batch, gifts]) => ({ link: link.id, from: up.orgName, batch, gifts }));
}

// --- The lines the super partner's organisation makes its work orders from ---
export type UpstreamTag = NonNullable<WorkOrder["upstream"]>;
export interface Handover { lines: FeedLine[]; extras: Record<string, Partial<WorkOrder>>; gifts: number }

export function handoverLines(link: SuperLink, up: Upstream, keys: string[], priceOf: (itemId: string) => number | undefined): Handover {
  const lines: FeedLine[] = [];
  const extras: Record<string, Partial<WorkOrder>> = {};
  let gifts = 0;
  for (const a of up.assignments.filter((x) => x.partnerId === link.partnerId && keys.includes(x.key))) {
    const pay = paymentsOf(a.key, up.workOrders);
    if (pay.length === 0) continue;
    gifts++;
    for (const w of pay) {
      const lineId = `${link.id}:${w.key}`, price = priceOf(w.itemId) ?? 0, parts = partsOf(w);
      lines.push({
        row: 0, lineId, transactionRef: `${link.id}-B${a.batch ?? 0}`, paidDate: w.paidDate, supporterId: link.funderId, supporterName: up.orgName, group: "", supporterKind: "organisation", credits: [],
        channel: "Super partner", merchant: "", method: "", itemId: w.itemId, itemName: w.itemName, amount: price, lineTotal: Math.round(price * parts * 100) / 100, currency: w.currency ?? "",
        quantity: parts, bundleQty: 1, customAmount: false, cause: w.cause ?? "", site: w.site ?? "", tribute: w.tribute ?? "", projectName: w.projectName ?? "", periodCount: w.periodsFixed ?? w.periodCount ?? 0, intention: "",
        subscriptionId: w.subscriptionId ? `${link.id}:${w.subscriptionId}` : "", instalmentNumber: w.instalmentNumber, prior: w.prior ?? null, carriedOver: w.carriedOver === true, heldByRep: false, repName: "",
        planStatus: w.planStatus ?? "", planNextDue: w.planNextDue ?? "", planPaid: w.planPaid ?? null, instalmentCount: w.instalmentCount, needsFeedback: true, legacyUpload: false, orderNo: `${link.id}-B${a.batch ?? 0}`, source: "super",
      });
      const tag: UpstreamTag = { link: link.id, org: link.upOrg, gift: a.key, key: w.key, ...(up.sandbox ? { sample: true as const } : {}) };
      extras[lineId] = { upstream: tag };
    }
  }
  return { lines, extras, gifts };
}

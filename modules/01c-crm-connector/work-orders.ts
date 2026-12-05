/**
 * work-orders.ts
 *
 * What it does: turns feed lines that need feedback into work orders (instruction tokens), and
 * compares them with the work orders that already exist, so running the same feed twice never
 * creates a second work order.
 * Who calls it: the pick-up job (DECISIONS 20) and, later, Module 4 (import and triage).
 * Depends on: feed.ts (pure functions, no database, no screen).
 *
 * Which category an item belongs to is set in OUTCOMES, not in the CRM (DECISIONS 31). The CRM
 * only says whether an item needs feedback.
 */

import type { Credit } from "./credits.js";
import type { FeedLine, PriorPayments } from "./feed.js";

// A work order moves through these stages. The planner only creates the first two.
// "excluded" is set by a person (DECISIONS 47): the work order is kept on file but is out of the active list.
export type WorkOrderStatus = "unrouted" | "ready" | "in_progress" | "delivered" | "reported" | "excluded";

// Why, by whom and when a work order was excluded, and the status to return to when it is restored.
export interface Exclusion {
  reason: string;
  by: string;
  at: string;
  was: "unrouted" | "ready";
}

export interface WorkOrder {
  key: string; // the CRM line id, unique and never reused, so it is the guard against duplicates (DECISIONS 46)
  lineId: string;
  transactionRef: string;
  paidDate: string;
  supporterId: string;
  supporterName: string; // display name only (privacy rule)
  group: string;
  supporterKind?: string; // "organisation" or "group" when the donor is not an individual. Absent on work orders made before DECISIONS 44
  credits?: Credit[]; // the credit chain, nearest first. Absent when the feed had none
  itemId: string;
  itemName: string;
  amount: number; // the price of one unit, for reference only (DECISIONS 81)
  customAmount?: true; // the gift is of the CRM's Custom Amount item (the donor chose the amount), so it is managed by hand (DECISIONS 129)
  partsAuto?: number; // no longer used (DECISIONS 127). Cleared when a work order is checked again
  partsManual?: string; // why this payment is for manual allocation (a custom amount, or marked by a person), absent when it is not
  partsByPerson?: true; // the manual mark was made by a person, so a price never takes it back
  partsFixed?: number; // parts of this payment as a person set them, when the CRM's quantity looked wrong (DECISIONS 87). Absent: parts come from the quantity
  looked?: string; // set by a person: the notes of the gift's Needs a look list they checked (DECISIONS 86). Resolved while the notes are still the same
  covers?: number; // how many instalments this payment covers, set by a person (DECISIONS 84). Absent: not checked, 1 is assumed. 1: checked, a normal payment
  lineTotal?: number; // what the whole line cost, when the CRM sent it (DECISIONS 82)
  currency?: string; // the currency code of the amount, absent when the feed gave none
  quantity: number;
  legacyUpload?: true; // uploaded from an old system, so paid date is the upload date (DECISIONS 55). Absent means a normal line
  orderNo?: string; // the CRM's order number, so another system's copy of this gift is recognised (DECISIONS 386)
  source?: string; // the preset that made it when it was not the CRM, for example "salesforce". Absent: the CRM (DECISIONS 386)
  bundleQty?: number; // parts of the item in the bundle bought, absent means 1 (DECISIONS 51)
  cause?: string; // the cause the gift was given to (DECISIONS 109)
  site?: string; // where the gift came from, as a country code (DECISIONS 261). Absent when not known. A label only: it changes nothing about how the gift is handled
  tribute?: string; // the donor's tribute or dedication: what the plaque of the outcome says, and what the partner needs to carry out the work order (DECISIONS 247)
  projectName?: string; // the project the donor chose on the line, absent when none or when general (DECISIONS 66)
  periodsFixed?: number; // the months a one-off payment covers, as a person set them when the CRM's count was missing or wrong (DECISIONS 126). Wins over periodCount
  periodCount?: number; // for a one-off payment: the months it covers (the item's plan length), absent means one period (DECISIONS 64)
  intention: string;
  subscriptionId: string;
  crmItem?: { id: string; name: string }; // the CRM item a gift was given under, when a person chose its benefit by hand (DECISIONS 384)
  proposal?: { id: string; line: string; release: string; partnerId?: string }; // made by a proposal's release (DECISIONS 414): the proposal, its line, the tranche that released it and the partner chosen for the line
  sourceOrder?: { id: string; sourceId: string }; // made by a Source order (DECISIONS 531): the order and the Source that pays for it. Tied to no gift
  upstream?: { link: string; org: string; gift: string; key: string; sample?: true }; // sample: it came from a sandbox, so it is invented data too (DECISIONS 438) // handed over by an organisation that funds this one as its super partner (DECISIONS 436): the link, that organisation, the gift there and the payment it mirrors
  sfDonor?: string; // the Salesforce donor number, when a person said it is a CRM donor and the gift moved to them (DECISIONS 403)
  crmSubscriptionId?: string; // the CRM's own plan ID, when a person joined this plan to an earlier one (DECISIONS 383)
  notContinuing?: string[]; // earlier plans a person said this one does not continue (DECISIONS 383)
  instalmentNumber: string;
  instalmentCount: string;
  prior?: PriorPayments; // what the plan already paid before it reached this system (DECISIONS 269). Refreshed with the plan facts at each import
  carriedOver?: true; // the plan was carried over from the old website (DECISIONS 264). Refreshed with the plan facts at each import
  byHand?: true; heldByRep?: true; repName?: string; repId?: string; priceListId?: string; priceListWas?: string; // byHand: staff marked this one gift for feedback (DECISIONS 476). a rep holds the money, not banked yet, and the rep's display name (DECISIONS 464). Refreshed at each import, so the mark goes when the status changes
  planStatus?: string; // the plan's status, next due date and instalments paid in the CRM. They change as the plan goes on, so they are refreshed quietly at each import (DECISIONS 62)
  planNextDue?: string;
  planPaid?: number;
  frameworkId?: string; // the framework template it was routed under (DECISIONS 59). Set when routed and kept: changing an item's framework later does not move work already made
  categoryId: string; // the category it is routed to, "" while unrouted
  status: WorkOrderStatus;
  exclusion?: Exclusion; // present only while status is "excluded"
}

// Rule (DECISIONS 51): parts = the bundle quantity times the order quantity. Prices play no part, so an old price does not matter.
export const partsOf = (w: Pick<WorkOrder, "quantity" | "bundleQty" | "partsFixed">): number => w.partsFixed ?? (w.bundleQty ?? 1) * w.quantity;
// The parts the CRM sent, whatever a person has set (DECISIONS 87).
export const sentPartsOf = (w: Pick<WorkOrder, "quantity" | "bundleQty">): number => (w.bundleQty ?? 1) * w.quantity;

export interface PlanOptions {
  categoryByItem: Record<string, string>; // CRM item id to category id, set in OUTCOMES
  frameworkByItem?: Record<string, string>; // CRM item id to the framework template that applies to it (its own, else its category's). DECISIONS 59
  usesFrameworks: boolean; // false for an organisation with no categories set up (DECISIONS 31, 40)
  feedIsComplete?: boolean; // true when the feed is the whole picture, not just recent lines, so missing lines can be spotted
  coverage?: { from: string; to: string }; // when given, only work orders paid inside these dates can be judged missing (an export covers a date range)
}

export interface ReviewItem {
  key: string;
  reason: "changed" | "no_longer_needs_feedback" | "missing_from_feed" | "no_longer_paid"; // no_longer_paid: it came again refunded, cancelled, deleted or replaced (DECISIONS 477)
  message: string;
  was?: string; // for "changed": what was saved, in words, so a person can see the difference (DECISIONS 48)
  now?: string; // for "changed": what the CRM says now
}

export interface Plan {
  created: WorkOrder[]; // new work orders to save
  updated: WorkOrder[]; // existing work orders given the bundle quantity they were missing (catalogue data, not a donor change)
  rerouted: WorkOrder[]; // existing unrouted work orders whose item now has a category (updated copies)
  unchanged: WorkOrder[];
  review: ReviewItem[]; // held for a person to approve, never changed automatically (DECISIONS 21)
}

// The category used when an organisation has none: a simple default journey.
export const DEFAULT_CATEGORY = "default";

// Rule: a work order is identified by its CRM line id alone (DECISIONS 46). The line id is unique and never reused, while the
// order reference can be blank or appear later, which would otherwise change the key and make a duplicate.
export const workOrderKey = (line: Pick<FeedLine, "lineId">) => line.lineId;

// The plan facts a line carries, only when it has them.
const planFacts = (line: FeedLine): Pick<WorkOrder, "planStatus" | "planNextDue" | "planPaid" | "carriedOver" | "prior" | "heldByRep" | "repName" | "repId" | "priceListId" | "byHand"> => ({
  ...(line.prior ? { prior: line.prior } : {}),
  ...(line.carriedOver ? { carriedOver: true as const } : {}),
  ...(line.byHand ? { byHand: true as const } : {}), ...(line.heldByRep ? { heldByRep: true as const } : {}), ...(line.repName !== "" ? { repName: line.repName } : {}), ...(line.repId ? { repId: line.repId } : {}), ...(line.priceListId ? { priceListId: line.priceListId } : {}), // held by a rep (DECISIONS 464)
  ...(line.planStatus !== "" ? { planStatus: line.planStatus } : {}),
  ...(line.planNextDue !== "" ? { planNextDue: line.planNextDue } : {}),
  ...(line.planPaid !== null ? { planPaid: line.planPaid } : {}),
});

// Rule: the framework a work order is routed under, kept on it from then on (DECISIONS 59). Nothing when the item has none.
const fwOf = (itemId: string, options: PlanOptions): { frameworkId?: string } => {
  const id = options.frameworkByItem?.[itemId] ?? "";
  return id === "" ? {} : { frameworkId: id };
};

// Rule: where a line goes. No categories in use: the default journey. Otherwise the item's category, or unrouted.
function route(itemId: string, options: PlanOptions): { categoryId: string; status: WorkOrderStatus } {
  if (!options.usesFrameworks) return { categoryId: DEFAULT_CATEGORY, status: "ready" };
  const categoryId = options.categoryByItem[itemId] ?? "";
  return categoryId === "" ? { categoryId: "", status: "unrouted" } : { categoryId, status: "ready" };
}

/**
 * Rules:
 * - A line needs a work order only when its item needs feedback.
 * - One work order per paid line. For recurring giving each paid instalment is its own line, so it
 *   is its own work order, linked to the subscription.
 * - Idempotent: a line that already has a work order is never created again.
 * - Unrouted (item not yet in a category) is allowed and never blocks. When the item is later
 *   mapped, the existing work order is rerouted.
 * - A work order is never changed or removed automatically after it exists. If the CRM line has
 *   since changed amount or supporter, lost its trigger, or (with a complete feed) disappeared, it is
 *   listed for review (DECISIONS 21).
 */
export function planWorkOrders(feed: FeedLine[], existing: WorkOrder[], options: PlanOptions): Plan {
  const byKey = new Map(existing.map((w) => [w.key, w]));
  const created: WorkOrder[] = [];
  const rerouted: WorkOrder[] = [];
  const updated: WorkOrder[] = [];
  const unchanged: WorkOrder[] = [];
  const review: ReviewItem[] = [];
  const seen = new Set<string>();

  for (const line of feed) {
    const key = workOrderKey(line);
    seen.add(key);
    const current = byKey.get(key);

    if (!current) {
      if (!line.needsFeedback) continue;
      if (created.some((w) => w.key === key)) continue; // the same line twice in one feed
      created.push({
        key,
        lineId: line.lineId,
        transactionRef: line.transactionRef,
        paidDate: line.paidDate,
        supporterId: line.supporterId,
        supporterName: line.supporterName,
        group: line.group,
        ...(line.supporterKind !== "individual" ? { supporterKind: line.supporterKind } : {}),
        ...(line.credits.length > 0 ? { credits: line.credits } : {}),
        itemId: line.itemId,
        itemName: line.itemName,
        amount: line.amount,
        ...(line.lineTotal !== null ? { lineTotal: line.lineTotal } : {}),
        ...(line.currency !== "" ? { currency: line.currency } : {}),
        quantity: line.quantity,
        ...(line.bundleQty !== 1 ? { bundleQty: line.bundleQty } : {}),
        ...(line.periodCount > 0 ? { periodCount: line.periodCount } : {}),
        ...(line.projectName !== "" ? { projectName: line.projectName } : {}),
        ...(line.cause !== "" ? { cause: line.cause } : {}),
        ...(line.tribute !== "" ? { tribute: line.tribute } : {}),
        ...(line.site !== "" ? { site: line.site } : {}),
        ...(line.customAmount ? { customAmount: true as const } : {}),
        ...(line.legacyUpload ? { legacyUpload: true as const } : {}),
        ...(line.orderNo ? { orderNo: line.orderNo } : {}),
        ...(line.source ? { source: line.source } : {}), ...(line.crmSubscriptionId ? { crmSubscriptionId: line.crmSubscriptionId } : {}), // the CRM's own plan ID of a joined plan (DECISIONS 484)
        intention: line.intention,
        subscriptionId: line.subscriptionId,
        instalmentNumber: line.instalmentNumber,
        instalmentCount: line.instalmentCount,
        ...planFacts(line),
        ...route(line.itemId, options),
        ...fwOf(line.itemId, options),
      });
      continue;
    }

    // Rule: an excluded work order is left alone. It is never reviewed, rerouted or recreated (DECISIONS 47).
    if (current.status === "excluded") {
      unchanged.push(current);
      continue;
    }

    // Rule: the bundle quantity and the legacy-upload mark come from the catalogue and the reference, not from the donor, so a work order made before they were known is given them quietly, and so is the plan link. Never reviewed.
    // A work order made before frameworks existed is given its framework once. One that already has a framework keeps it.
    const fwMissing = current.frameworkId === undefined && (options.frameworkByItem?.[current.itemId] ?? "") !== "";

    // Also the plan link (subscription, instalment number and count), which comes from the plans file and can be completed later (DECISIONS 56).
    // Rule (DECISIONS 386): an order number the saved work order lacks is filled in quietly.
    let have = current.orderNo === undefined && line.orderNo ? { ...current, orderNo: line.orderNo } : current;
    const orderFilled = have !== current;
    const refFilled = current.transactionRef === "" && line.transactionRef !== "";
    const planFactsChanged = (current.planStatus ?? "") !== line.planStatus || (current.carriedOver === true) !== line.carriedOver || (current.byHand === true) !== (line.byHand === true) || (current.heldByRep === true) !== line.heldByRep || (current.repName ?? "") !== line.repName || (current.repId ?? "") !== (line.repId ?? "") || (current.priceListId ?? "") !== (line.priceListId ?? "") || JSON.stringify(current.prior ?? null) !== JSON.stringify(line.prior) || (current.planNextDue ?? "") !== line.planNextDue || (current.planPaid ?? null) !== line.planPaid;
    const planChanged = refFilled || planFactsChanged || (current.supporterId === line.supporterId && current.supporterName !== line.supporterName && line.supporterName !== "") || current.subscriptionId !== line.subscriptionId || current.instalmentNumber !== line.instalmentNumber || current.instalmentCount !== line.instalmentCount;
    if (fwMissing || (current.currency ?? "") !== line.currency || (current.lineTotal ?? null) !== line.lineTotal || (current.bundleQty ?? 1) !== line.bundleQty || (current.periodCount ?? 0) !== line.periodCount || (current.projectName ?? "") !== line.projectName || (current.cause ?? "") !== line.cause || (current.site ?? "") !== line.site || (current.tribute ?? "") !== line.tribute || (current.customAmount === true) !== line.customAmount || (current.legacyUpload === true) !== line.legacyUpload || planChanged || orderFilled) {
      const { customAmount: _cu2, cause: _ca, tribute: _tr, site: _si, lineTotal: _lt, currency: _cu, bundleQty: _b, periodCount: _c, projectName: _j, legacyUpload: _l, planStatus: _s, planNextDue: _n, planPaid: _p, carriedOver: _co, byHand: _bh, heldByRep: _hb, repName: _rn, repId: _ri, priceListId: _pl, prior: _pr, ...rest } = have;
      have = {
        ...rest,
        ...(fwMissing ? fwOf(current.itemId, options) : {}),
        transactionRef: current.transactionRef || line.transactionRef, ...(current.supporterId === line.supporterId && line.supporterName !== "" ? { supporterName: line.supporterName } : {}), // a corrected name follows the CRM (DECISIONS 477)
        subscriptionId: line.subscriptionId,
        instalmentNumber: line.instalmentNumber,
        instalmentCount: line.instalmentCount,
        ...planFacts(line),
        ...(line.currency !== "" ? { currency: line.currency } : {}),
        ...(line.lineTotal !== null ? { lineTotal: line.lineTotal } : {}),
        ...(line.bundleQty !== 1 ? { bundleQty: line.bundleQty } : {}),
        ...(line.periodCount > 0 ? { periodCount: line.periodCount } : {}),
        ...(line.projectName !== "" ? { projectName: line.projectName } : {}),
        ...(line.cause !== "" ? { cause: line.cause } : {}),
        ...(line.tribute !== "" ? { tribute: line.tribute } : {}),
        ...(line.site !== "" ? { site: line.site } : {}),
        ...(line.customAmount ? { customAmount: true as const } : {}),
        ...(line.legacyUpload ? { legacyUpload: true as const } : {}),
      };
      updated.push(have);
    }

    if (!line.needsFeedback) {
      review.push({ key, reason: "no_longer_needs_feedback", message: "The CRM item no longer says it needs feedback. The work order was kept." });
    } else if (current.amount !== line.amount || current.supporterId !== line.supporterId && line.supporterId !== (current.sfDonor ? `SF-${current.sfDonor}` : undefined)) {
      review.push({ key, reason: "changed", message: "The amount or supporter changed in the CRM after the work order was created.", was: `amount ${current.amount}, supporter ${current.supporterId}`, now: `amount ${line.amount}, supporter ${line.supporterId}` });
    }

    if (current.status === "unrouted") {
      const r = route(current.itemId, options);
      if (r.status === "ready") {
        rerouted.push({ ...have, ...r, ...(have.frameworkId === undefined ? fwOf(have.itemId, options) : {}) });
        if (have !== current) updated.pop();
        continue;
      }
    }
    unchanged.push(have);
  }

  if (options.feedIsComplete) {
    const sources = new Set(feed.map((l) => l.source ?? "")); // Rule (DECISIONS 386): a file can only say that its own source's lines are missing
    for (const w of existing) {
      if (!sources.has(w.source ?? "")) continue;
      const inside = !options.coverage || (w.paidDate >= options.coverage.from && w.paidDate <= options.coverage.to && w.paidDate !== "");
      if (!seen.has(w.key) && inside && w.status !== "excluded" && w.legacyUpload !== true) review.push({ key: w.key, reason: "missing_from_feed", message: "The line is no longer in the CRM feed (refunded, deleted or replaced). The work order was kept." });
    }
  }
  return { created, updated, rerouted, unchanged, review };
}

// Rule (DECISIONS 47): a person can exclude a work order that has not started (unrouted or ready), for a stated reason.
// The work order stays on file so the import never recreates it. Returns the updated copy, or an error in plain English.
export function excludeWorkOrder(w: WorkOrder, reason: string, by: string, at: string): { order: WorkOrder } | { error: string } {
  const why = reason.trim();
  if (w.status === "excluded") return { error: "That work order is already excluded." };
  if (w.status !== "unrouted" && w.status !== "ready") return { error: "Work has already started on this one, so it cannot be excluded." };
  if (why.length < 3) return { error: "Give a reason for excluding it." };
  return { order: { ...w, status: "excluded", exclusion: { reason: why.slice(0, 300), by, at, was: w.status } } };
}

// Rule: restoring puts it back where it was (unrouted or ready). An unrouted one is rerouted by the normal rules.
export function restoreWorkOrder(w: WorkOrder): { order: WorkOrder } | { error: string } {
  if (w.status !== "excluded" || !w.exclusion) return { error: "That work order is not excluded." };
  const { exclusion, ...rest } = w;
  return { order: { ...rest, status: exclusion.was } };
}

// Rule (DECISIONS 126): the months a one-off payment covers: the person's setting, else the CRM's count, else one.
export const periodsOf = (w: Pick<WorkOrder, "periodsFixed" | "periodCount">): number => Math.max(1, w.periodsFixed ?? w.periodCount ?? 1);

// Rule (DECISIONS 82): what a line cost, for reference. The CRM's total when it sends one, else the unit price times the quantity.
export const lineValue = (w: Pick<WorkOrder, "amount" | "quantity" | "lineTotal">): number => w.lineTotal ?? w.amount * w.quantity;

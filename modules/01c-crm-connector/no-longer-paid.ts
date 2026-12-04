/**
 * no-longer-paid.ts
 *
 * What it does: notices when a gift OUTCOMES already holds comes from the CRM again as refunded, cancelled, failed, deleted or replaced (DECISIONS 477),
 * and asks a person to look at it.
 * Who calls it: the pick-up (modules/00-platform/pickup.ts). Depends on: the feed's left-out rows and the saved work orders. Pure.
 *
 * Rules:
 * - Rule: such a line is left out of the feed's gifts, as before. If OUTCOMES holds a work order for it, that work order is put in front of a person
 *   under "No longer paid in the CRM". It is never removed or changed by itself (DECISIONS 21): work may already have started on it.
 * - Rule: a work order a person already excluded is not asked about again.
 * - Rule: a line OUTCOMES never held is ignored, so the first read of a CRM asks nothing.
 */

import type { SkippedRow } from "./feed.js";
import type { ReviewItem, WorkOrder } from "./work-orders.js";

const WHY: Record<SkippedRow["reason"], string> = {
  not_paid: "The CRM no longer shows this gift as paid. It may have been refunded, cancelled or have failed.",
  deleted: "This gift was deleted in the CRM.",
  superseded: "The CRM says the donor paid this in another order, so this one was replaced.",
  not_a_gift: "The CRM now says this order is not a donation.",
  other_site: "This gift is from a site this organisation does not take (Organisation, Profile).",
};

export function noLongerPaid(skipped: SkippedRow[], existing: WorkOrder[]): ReviewItem[] {
  const held = new Map(existing.filter((w) => w.status !== "excluded").map((w) => [w.lineId, w]));
  const out = new Map<string, ReviewItem>();
  for (const s of skipped) {
    const w = held.get(s.lineId);
    if (w) out.set(w.key, { key: w.key, reason: "no_longer_paid", message: `${WHY[s.reason]} The work order was kept. Look at it before more work is done, and exclude it if the gift is not to be delivered.` });
  }
  return [...out.values()];
}

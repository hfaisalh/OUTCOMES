/**
 * no-longer-paid.test.ts
 *
 * What it does: shows what happens when a gift OUTCOMES already holds changes in the CRM afterwards (DECISIONS 477): a refund or a cancellation
 * is put in front of a person, and a corrected donor name follows quietly. Invented data only.
 * Who calls it: vitest. Depends on: no-longer-paid.ts, feed.ts and work-orders.ts.
 */
import { describe, expect, it } from "vitest";
import { MWF_CRM_CONFIG, readFeed } from "./feed";
import { noLongerPaid } from "./no-longer-paid";
import { planWorkOrders, type WorkOrder } from "./work-orders";

const row = (over: Record<string, string> = {}): Record<string, string> => ({ line_id: "1001", transaction_ref: "REF-1001", status: "paid", paid_at: "2026-08-26 10:00:00", supporter_id: "D1", supporter_name: "Sample Person", item_id: "53", item_code: "MWF-ORP-001", item_name: "Orphan Sponsorship", item_feedback: "2", is_recurring: "0", amount: "35", quantity: "1", ...over });
const read = (rows: Record<string, string>[]) => readFeed(rows, MWF_CRM_CONFIG);
const plan = (rows: Record<string, string>[], existing: WorkOrder[] = []) => planWorkOrders(read(rows).lines, existing, { categoryByItem: {}, usesFrameworks: false });
const saved = plan([row()]).created;

describe("a gift already held that the CRM later refunds, cancels or deletes", () => {
  it("is put in front of a person, with the work order kept", () => {
    for (const change of [{ status: "refunded" }, { status: "cancelled" }, { is_deleted: "1" }, { superseded_by: "REF-2000" }] as Record<string, string>[]) {
      const asked = noLongerPaid(read([row(change)]).skipped, saved);
      expect(asked.map((r) => [r.key, r.reason])).toEqual([["1001", "no_longer_paid"]]);
      expect(asked[0]!.message).toContain("The work order was kept.");
    }
  });
  it("says which: a refund or cancellation, a deletion, or paid in another order", () => {
    expect(noLongerPaid(read([row({ status: "refunded" })]).skipped, saved)[0]!.message).toContain("no longer shows this gift as paid");
    expect(noLongerPaid(read([row({ is_deleted: "1" })]).skipped, saved)[0]!.message).toContain("deleted in the CRM");
    expect(noLongerPaid(read([row({ superseded_by: "REF-2000" })]).skipped, saved)[0]!.message).toContain("another order");
  });
  it("asks nothing about a line AMAL Platform never held, or one a person already excluded", () => {
    expect(noLongerPaid(read([row({ line_id: "9999", status: "refunded" })]).skipped, saved)).toEqual([]);
    expect(noLongerPaid(read([row({ status: "refunded" })]).skipped, saved.map((w) => ({ ...w, status: "excluded" as const })))).toEqual([]);
  });
});

describe("a donor's name corrected in the CRM", () => {
  it("follows quietly on the gifts already held, with nothing for a person to review", () => {
    const again = plan([row({ supporter_name: "Sample Person-Khan" })], saved);
    expect(again.updated.map((w) => w.supporterName)).toEqual(["Sample Person-Khan"]);
    expect(again.review).toEqual([]);
  });
  it("is left alone when the gift now belongs to another donor, which a person reviews", () => {
    const again = plan([row({ supporter_id: "D2", supporter_name: "Another Person" })], saved);
    expect([...again.updated, ...again.unchanged][0]!.supporterName).toBe("Sample Person");
    expect(again.review.map((r) => r.reason)).toEqual(["changed"]);
  });
});

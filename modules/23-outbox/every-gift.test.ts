/**
 * every-gift.test.ts
 *
 * What it does: shows which late gifts get a reminder of their own, with invented plans (DECISIONS 399). Tests double as examples.
 * Who calls it: vitest. Depends on: every-gift.ts.
 */
import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders";
import { lateGifts } from "./every-gift";
import type { GatherInput } from "./facts";

const pay = (sub: string, due: string): WorkOrder => ({
  key: `k-${sub}`, lineId: `k-${sub}`, transactionRef: "T", paidDate: "2026-09-01", supporterId: "D1", supporterName: "Sample Donor", group: "", itemId: "PUMP", itemName: "Small Pump",
  amount: 18, quantity: 1, intention: "", subscriptionId: sub, instalmentNumber: "1", instalmentCount: "10", planStatus: "active", planNextDue: due, categoryId: "c", status: "ready",
});
const input = { today: "2026-10-25", workOrders: [pay("fresh", "2026-10-20"), pay("old", "2026-09-01"), pay("covered", "2026-10-20"), pay("ahead", "2026-12-01")], frameworks: [] } as unknown as GatherInput;

describe("reminders for late gifts without one", () => {
  it("is made while late and within the grace days, never for one already past them or already reminded", () => {
    const facts = lateGifts(input, 15, new Set(["sub:covered"]));
    expect(facts.map((f) => [f.key, f.behindDays, f.amount, f.donorName])).toEqual([["sub:fresh", 5, "18 a month", "Sample Donor"]]);
  });
});

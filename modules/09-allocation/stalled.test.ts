/**
 * stalled.test.ts
 *
 * What it does: shows which gifts are stalled, with invented plans (DECISIONS 399). Tests double as examples.
 * Who calls it: vitest. Depends on: stalled.ts.
 */
import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders";
import { lateness, stalledGifts } from "./stalled";

const pay = (sub: string, due: string, planStatus = "active"): WorkOrder => ({
  key: `k-${sub}`, lineId: `k-${sub}`, transactionRef: "T", paidDate: "2026-09-01", supporterId: "D1", supporterName: "Sample Donor", group: "", itemId: "PUMP", itemName: "Small Pump",
  amount: 18, quantity: 1, intention: "", subscriptionId: sub, instalmentNumber: "1", instalmentCount: "10", planStatus, planNextDue: due, categoryId: "c", status: "ready",
});

describe("stalled gifts", () => {
  const orders = [pay("late", "2026-10-01"), pay("justlate", "2026-10-20"), pay("paused", "2026-09-01", "paused"), pay("ahead", "2026-12-01")];
  it("counts the days late of every running recurring plan, whatever the item", () => {
    expect(lateness(orders, "2026-10-25")).toEqual({ "sub:late": 24, "sub:justlate": 5 });
  });
  it("is stalled only past the grace days", () => {
    expect([...stalledGifts(orders, "2026-10-25", 15)]).toEqual(["sub:late"]);
  });
});

/**
 * continuation.test.ts
 *
 * What it does: tests, with invented plans, the question asked after a Direct Debit change and what each answer does (DECISIONS 383).
 * Who calls it: vitest. Depends on: continuation.ts.
 */
import { describe, expect, it } from "vitest";
import { answerContinuation, answerMany, awaitingPlans, holdPlans, keepJoined, openContinuations } from "./continuation";

const pay = (key: string, sub: string, paid: string, over: Record<string, unknown> = {}) => ({ key, subscriptionId: sub, paidDate: paid, supporterId: "D1", supporterName: "Sample Donor", itemId: "ORP", itemName: "Orphan Sponsorship", amount: 30, status: "ready", planStatus: "active", ...over }) as never;
const old = (over: Record<string, unknown> = {}) => pay("L1", "11", "2026-09-10", { planNextDue: "2026-10-10", ...over });
const fresh = (over: Record<string, unknown> = {}) => pay("L2", "22", "2026-10-12", { amount: 35, ...over });

describe("a plan that may carry on under a new ID", () => {
  it("is asked about when the old plan is cancelled, showing both amounts", () => {
    expect(openContinuations([old({ planStatus: "cancelled" }), fresh()], "2026-10-13")).toEqual([{ oldSub: "11", newSub: "22", supporterName: "Sample Donor", itemName: "Orphan Sponsorship", oldAmount: 30, newAmount: 35, currency: "", expected: "2026-10-10", holdUntil: "2026-10-17", newFirstPaid: "2026-10-12" }]);
  });
  it("is asked about when the expected payment did not come, though the plan still says active", () => {
    expect(openContinuations([old(), fresh()], "2026-10-13").length).toBe(1);
    expect(openContinuations([old(), fresh({ paidDate: "2026-09-20" })], "2026-10-01")).toEqual([]); // the old payment is not due yet: a second sponsorship
  });
  it("is not asked for another donor, another benefit, a finished term or a plan started long after", () => {
    for (const n of [fresh({ supporterId: "D2" }), fresh({ itemId: "HIF" }), fresh({ paidDate: "2026-12-01" })]) expect(openContinuations([old({ planStatus: "cancelled" }), n], "2026-12-02")).toEqual([]);
    expect(openContinuations([old({ planStatus: "completed" }), fresh()], "2026-10-13")).toEqual([]);
  });
  it("holds the old place for 7 days past the expected date, and longer while a question is open", () => {
    const status = (orders: never[], today: string) => (holdPlans(orders, today)[0] as { planStatus: string }).planStatus;
    expect(status([old({ planStatus: "cancelled" })], "2026-10-17")).toBe("active");
    expect(status([old({ planStatus: "cancelled" })], "2026-10-18")).toBe("cancelled");
    expect(status([old({ planStatus: "cancelled" }), fresh()], "2026-11-20")).toBe("active");
    expect([...awaitingPlans([old({ planStatus: "cancelled" }), fresh()], "2026-10-13")]).toEqual(["sub:22"]);
  });
  it("joins the new plan on Yes, and keeps it joined at the next import", () => {
    const orders = [old({ planStatus: "cancelled" }), fresh()];
    const r = answerContinuation(orders, "2026-10-13", "11", "22", true);
    expect("changed" in r && r.changed.map((w) => [w.key, w.subscriptionId, w.crmSubscriptionId])).toEqual([["L2", "11", "22"]]);
    if (!("changed" in r)) return;
    const after = [orders[0]!, ...r.changed];
    expect(openContinuations(after, "2026-10-13")).toEqual([]);
    expect(keepJoined([{ subscriptionId: "22" }, { subscriptionId: "99" }], after)).toEqual([{ subscriptionId: "11", crmSubscriptionId: "22" }, { subscriptionId: "99" }]); // the CRM's own plan ID is kept beside the plan it joined (DECISIONS 484)
  });
  it("keeps every plan's own ID when one joined plan is then joined to an earlier one", () => {
    const rows = [old({ planStatus: "cancelled" }), fresh(), pay("L3", "33", "2026-11-12")];
    const apply = (orders: never[], oldSub: string, newSub: string) => {
      const r = answerContinuation(orders, "2026-11-13", oldSub, newSub, true);
      if (!("changed" in r)) throw new Error("not answered");
      return orders.map((w) => r.changed.find((c) => c.key === (w as { key: string }).key) ?? w) as never[];
    };
    const after = apply(apply(rows, "22", "33"), "11", "22"); // the later pair is answered first
    expect(after.map((w) => (w as { crmSubscriptionId?: string }).crmSubscriptionId)).toEqual([undefined, "22", "33"]);
    expect(keepJoined([{ subscriptionId: "22" }, { subscriptionId: "33" }], after)).toEqual([{ subscriptionId: "11", crmSubscriptionId: "22" }, { subscriptionId: "11", crmSubscriptionId: "33" }]);
  });
  it("remembers a No and releases the old place after the 7 days", () => {
    const orders = [old({ planStatus: "cancelled" }), fresh()];
    const r = answerContinuation(orders, "2026-10-13", "11", "22", false);
    if (!("changed" in r)) throw new Error("not answered");
    const after = [orders[0]!, ...r.changed];
    expect(openContinuations(after, "2026-10-20")).toEqual([]);
    expect((holdPlans(after, "2026-10-20")[0] as { planStatus: string }).planStatus).toBe("cancelled");
    expect(answerContinuation(after, "2026-10-20", "11", "22", true)).toEqual({ error: "That question is no longer open. Refresh the page." });
  });
});

describe("answering a listed group (DECISIONS 398)", () => {
  const other = (key: string, sub: string, paid: string, over: Record<string, unknown> = {}) => pay(key, sub, paid, { supporterId: "D2", ...over });
  it("answers only the pairs given, and leaves one that is no longer open", () => {
    const rows = [old({ planStatus: "cancelled" }), fresh(), other("L3", "33", "2026-09-10", { planStatus: "cancelled", planNextDue: "2026-10-10" }), other("L4", "44", "2026-10-12")];
    const r = answerMany(rows, "2026-10-13", [["11", "22"], ["99", "98"]]);
    expect([r.done, r.left, r.changed.map((w) => w.key)]).toEqual([[["11", "22"]], 1, ["L2"]]);
  });
});


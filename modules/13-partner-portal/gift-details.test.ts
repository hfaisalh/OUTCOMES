/**
 * gift-details.test.ts
 *
 * What it does: tests what a partner may know about a gift (DECISIONS 259): the facts for a one-off gift and a recurring plan, the tribute from the start, the delivery phases and the answer-by day, and above all that nothing about a donor or any money is carried.
 * Invented gifts. These tests double as examples. Who calls it: vitest. Depends on: gift-details.ts.
 */
import { describe, expect, it } from "vitest";
import { giftDetails } from "./gift-details";
import type { WorkOrder } from "../01c-crm-connector/work-orders";
import type { FrameworkTemplate } from "../02-project-rules/categories";
import type { Assignment } from "../08-assignment/assignment";

const wo = (key: string, over: Partial<WorkOrder> = {}): WorkOrder => ({
  key, lineId: key, transactionRef: "T-SECRET-REF", paidDate: "2026-10-05", supporterId: "DONOR-777", supporterName: "Private Donor Name", group: "Secret Group", itemId: "I11", itemName: "Small Pump", amount: 30, lineTotal: 90, currency: "GBP", quantity: 1,
  intention: "In memory of", cause: "Water", tribute: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", frameworkId: "wf", categoryId: "water", status: "ready", ...over,
}) as WorkOrder;
const fw = { id: "wf", name: "Pump", unitsPerBeneficiary: 1, unit: "pump", cycle: "one_off", reportType: "r", assign: "auto", confirmDays: 5, stages: [{ id: "survey", label: "Survey the site", days: 7 }, { id: "build", label: "Build the pump", days: 21 }] } as unknown as FrameworkTemplate;
const asg = (key: string, parts = 1): Assignment => ({ key, partnerId: "p1", giftProjectId: "g1", itemId: "I11", parts, how: "auto", at: "2026-11-02T09:00:00Z", batch: 1 });
const run = (assignments: Assignment[], workOrders: WorkOrder[]) => giftDetails({ assignments, workOrders, frameworks: [fw] });

describe("how long a partner has to complete a gift (decision 315)", () => {
  it("adds up the phase days, and gives the last day once the gift is allocated", () => {
    const before = run([asg("G1")], [wo("G1")])["G1"]!;
    expect(before.completeWithin).toBe(28); // 7 days to survey and 21 to build
    expect(before.completeBy).toBeUndefined(); // not allocated yet
    const after = giftDetails({ assignments: [asg("G1")], workOrders: [wo("G1")], frameworks: [fw], allocations: [{ key: "G1", at: "2026-11-10T08:00:00Z" }] })["G1"]!;
    expect(after.completeBy).toBe("2026-12-08");
  });
  it("uses the benefit's own days from the start of the journey when it sets them", () => {
    const d = giftDetails({ assignments: [asg("G1")], workOrders: [wo("G1")], frameworks: [fw], itemTimelines: { I11: { days: 60 } } })["G1"]!;
    expect(d.completeWithin).toBe(60);
    expect(d.completeBy).toBe("2026-12-04"); // a single payment, paid 5 Oct: the journey starts that day
  });
});

describe("what a partner may know about a gift", () => {
  it("describes a one-off gift: the facts, the tribute from the start, what delivering it involves, and when to answer by", () => {
    const d = run([asg("G1", 2)], [wo("G1", { tribute: "For my late mother, Aisha" })])["G1"]!;
    expect(d).toMatchObject({ reference: "G1", recurring: false, units: 2, cause: "Water", intention: "In memory of", tribute: "For my late mother, Aisha", review: true, feedback: true });
    expect(d.phases).toEqual([{ id: "survey", label: "Survey the site", days: 7 }, { id: "build", label: "Build the pump", days: 21 }]);
    expect(d.answerBy).toBe("2026-11-07"); // assigned 2 Nov, the workflow gives 5 days
    expect(d.planned).toBeUndefined();
  });

  it("describes a recurring plan by joining its payments: how many are planned and made, the first tribute given", () => {
    const orders = [wo("L2", { subscriptionId: "S9", instalmentCount: "12", paidDate: "2026-10-05", tribute: "" }), wo("L3", { subscriptionId: "S9", instalmentCount: "12", paidDate: "2026-11-05", tribute: "In loving memory" }), wo("OTHER", { subscriptionId: "S1", tribute: "Not this plan" })];
    const d = run([asg("sub:S9")], orders)["sub:S9"]!;
    expect(d).toMatchObject({ recurring: true, planned: 12, paid: 2, tribute: "In loving memory" });
  });

  it("uses the CRM's own count of payments made when it gives one, and 3 days when the workflow has none", () => {
    const d = giftDetails({ assignments: [asg("sub:S9")], workOrders: [wo("L2", { subscriptionId: "S9", planPaid: 5, frameworkId: "" })], frameworks: [fw] })["sub:S9"]!;
    expect(d.paid).toBe(5);
    expect(d.answerBy).toBe("2026-11-05");
    expect(d.phases).toEqual([expect.objectContaining({ label: "Delivered by the partner" })]); // no workflow phase: the one implied phase (DECISIONS 360)
  });

  it("never carries the donor or any money, whatever the work order holds", () => {
    const all = JSON.stringify(run([asg("G1")], [wo("G1", { tribute: "A tribute" })]));
    for (const secret of ["Private Donor Name", "DONOR-777", "Secret Group", "T-SECRET-REF", "GBP"]) expect(all).not.toContain(secret);
    expect(all).not.toMatch(/amount|lineTotal|price|currency|supporter/i);
    expect(Object.keys(run([asg("G1")], [wo("G1")])["G1"]!).sort()).toEqual(["answerBy", "cause", "completeWithin", "feedback", "intention", "phases", "recurring", "reference", "review", "tribute", "units"]);
  });

  it("still describes a gift whose work order is missing, with empty facts", () => {
    expect(run([asg("GONE")], [])["GONE"]).toMatchObject({ cause: "", intention: "", tribute: "", phases: [expect.objectContaining({ label: "Delivered by the partner" })], recurring: false });
  });
});

describe("a sponsor behind on payment (decision 339)", () => {
  it("carries the notice the server worked out for that gift only, and nothing about the donor", () => {
    const d = giftDetails({ assignments: [asg("G1"), asg("G2")], workOrders: [wo("G1"), wo("G2")], frameworks: [fw], notices: { G1: "Payment behind by 3 days. The place is kept for now." } });
    expect(d["G1"]!.paymentNotice).toBe("Payment behind by 3 days. The place is kept for now.");
    expect(d["G2"]!.paymentNotice).toBeUndefined();
    expect(JSON.stringify(d)).not.toContain("Private Donor Name");
  });
});

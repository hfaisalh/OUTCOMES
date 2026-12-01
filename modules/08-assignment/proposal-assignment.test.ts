/**
 * proposal-assignment.test.ts
 *
 * What it does: examples of Assignment and batches for work orders made by a proposal (DECISIONS 414): they go to the partner chosen on the proposal (room not counted), are refused with a reason when that partner cannot take them, and each release is a batch of its own.
 * Who calls it: vitest. Depends on: assignment.ts and batches.ts. Invented gifts and partners only.
 */

import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders";
import type { Project } from "../06-projects/projects";
import { emptyAssignments, runAssignment, suggestAssignments, type AssignContext } from "./assignment";
import { labelBatches } from "./batches";

const wo = (key: string, over: Partial<WorkOrder> = {}): WorkOrder => ({
  key, lineId: key, transactionRef: "P-0001", paidDate: "2027-02-03", supporterId: "FND-0001", supporterName: "Sample Foundation", group: "", itemId: "PUMP", itemName: "Small Pump", amount: 150, quantity: 20,
  intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", frameworkId: "wf-pump", categoryId: "water", status: "ready", ...over,
});
const partner = (id: string, name: string, over: Partial<Project> = {}): Project => ({ id, name, aliases: [], levels: [], types: [], status: "active", ddStatus: "approved", ddReview: "2027-12-31", itemIds: ["PUMP"], benefitTerms: { PUMP: { capacity: 5 } }, ...over } as Project);
const ctx = (workOrders: WorkOrder[], partners: Project[]): AssignContext => ({ workOrders, partners, giftProjects: [], modeOf: () => "auto", reassignOf: () => true, urgentOf: () => true, urgent: new Set(), today: "2027-02-04", now: "2027-02-04T10:00:00Z" });
const tag = (partnerId: string, release = "T1") => ({ proposal: { id: "P-0001", line: "L1", release, partnerId } });

describe("work orders made by a proposal", () => {
  it("go to the partner chosen on the proposal, even past its usual room", () => {
    const s = suggestAssignments(ctx([wo("P-0001-L1-T1", tag("builders"))], [partner("first", "First"), partner("builders", "Builders")]), emptyAssignments());
    expect([s[0]?.partnerId, s[0]?.why, s[0]?.group]).toEqual(["builders", "Goes to Builders (chosen on proposal P-0001)", "P-0001/T1"]);
  });
  it("wait with the reason when the chosen partner cannot take them", () => {
    const s = suggestAssignments(ctx([wo("P-0001-L1-T1", tag("builders"))], [partner("builders", "Builders", { status: "pending" })]), emptyAssignments());
    expect(s[0]?.partnerId).toBe("");
    expect(s[0]?.why).toMatch(/partner chosen on proposal P-0001 cannot take it/);
  });
  it("are batched on their own: one release, one batch", () => {
    const r = runAssignment(ctx([wo("G1", { proposal: undefined, quantity: 1 }), wo("P-0001-L1-T1", tag("builders")), wo("P-0001-L2-T1", { ...tag("builders"), itemId: "PUMP" }), wo("G2", { proposal: undefined, quantity: 1, paidDate: "2027-02-05" })], [partner("builders", "Builders", { benefitTerms: { PUMP: { capacity: 99 } } })]), emptyAssignments());
    expect(r.value.records.map((a) => [a.key, a.batch])).toEqual([["G1", 1], ["P-0001-L1-T1", 2], ["P-0001-L2-T1", 2], ["G2", 1]]);
  });
});

describe("batch labels with releases", () => {
  it("never puts an ordinary gift into a release's batch, and opens the next number after it", () => {
    const at = (k: string) => `2027-02-0${k}T00:00:00Z`;
    const out = labelBatches<{ key: string; partnerId: string; at: string; group?: string; batch?: number }>([{ key: "a", partnerId: "p", at: at("1"), group: "P-0001/T1" }, { key: "b", partnerId: "p", at: at("2") }, { key: "c", partnerId: "p", at: at("3"), group: "P-0001/T2" }], () => 10);
    expect(out.map((r) => r.batch)).toEqual([1, 2, 3]);
  });
});

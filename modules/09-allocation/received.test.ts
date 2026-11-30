/**
 * received.test.ts
 *
 * What it does: tests what an institute has received (DECISIONS 375) on an invented orphan home: sponsorships there, Hifz by another partner taking place there, and a pump delivered there.
 * Who calls it: vitest. Depends on: received.ts and institutes.ts.
 */
import { describe, expect, it } from "vitest";
import { siteOfCluster } from "../06-projects/institutes";
import { applySiteAction, benefitsReceived, type ReceivedInput } from "./received";

const cluster = (id: string, partnerId: string, atSite?: string) => ({ id, name: id, label: "", parentId: "", place: "", status: "active" as const, partnerId, ...(atSite ? { atSite } : {}) });
const giftProjects = [
  { id: "care", name: "Care", crmNames: [], partnerIds: ["pk"], itemIds: ["CARE"], clusters: [cluster("aghosh", "pk")] },
  { id: "hifz", name: "Hifz", crmNames: [], partnerIds: ["mqi"], itemIds: ["HIFZ"], clusters: [cluster("tutor", "mqi", "care/aghosh")] },
];
const enr = (id: string, project: string, clusterId: string, itemId: string) => ({ id, beneficiaryId: "B1", giftProjectId: project, clusterId, itemId, role: "", status: "active" as const, since: "2026-01-01" });
const alc = (key: string, kind: "beneficiary" | "outcome", enrolmentId: string, outcomeRef: string, itemId: string, parts = 1) => ({ key, kind, enrolmentId, outcomeRef, giftProjectId: "care", itemId, parts, how: "auto" as const, at: "2026-02-01" });
const data: ReceivedInput = {
  giftProjects, beneficiaries: [{ id: "B1", partnerId: "pk" } as never],
  enrolments: [enr("E1", "care", "aghosh", "CARE"), enr("E2", "hifz", "tutor", "HIFZ")],
  allocations: { counter: 1, records: [alc("sub:7", "beneficiary", "E1", "", "CARE"), alc("G2", "beneficiary", "E2", "", "HIFZ"), alc("G3", "outcome", "", "OUT-0001", "PUMP")] },
  assignments: [{ key: "G3", partnerId: "water" }],
  payments: [
    { key: "L1", subscriptionId: "7", lineTotal: 30, currency: "GBP" }, { key: "L2", subscriptionId: "7", lineTotal: 30, currency: "GBP" },
    { key: "G2", amount: 25, quantity: 1, currency: "GBP" }, { key: "G3", lineTotal: 150, currency: "USD" },
  ],
};

describe("what an institute has received", () => {
  it("counts a cluster that takes place there at that institute", () => {
    expect(siteOfCluster(giftProjects, "hifz", "tutor")).toBe("care/aghosh");
    expect(siteOfCluster(giftProjects, "care", "aghosh")).toBe("care/aghosh");
  });
  it("lists each benefit with who delivers it, people and value, each currency apart", () => {
    expect(benefitsReceived("care/aghosh", data)).toEqual([
      { itemId: "CARE", partnerId: "pk", people: 1, outcomes: 0, gifts: 1, value: { GBP: 60 } },
      { itemId: "HIFZ", partnerId: "mqi", people: 1, outcomes: 0, gifts: 1, value: { GBP: 25 } },
    ]);
  });
  it("adds an outcome once a person says it was delivered there", () => {
    const r = applySiteAction(giftProjects, data.allocations, { action: "alc-site", outcomeRef: "OUT-0001", atSite: "care/aghosh" });
    expect(r && "value" in r).toBe(true);
    if (!r || !("value" in r)) return;
    expect(benefitsReceived("care/aghosh", { ...data, allocations: r.value }).find((x) => x.itemId === "PUMP")).toEqual({ itemId: "PUMP", partnerId: "water", people: 0, outcomes: 1, gifts: 1, value: { USD: 150 } });
    expect(applySiteAction(giftProjects, data.allocations, { action: "alc-site", outcomeRef: "OUT-0001", atSite: "no/where" })).toEqual({ error: "That institute was not found." });
  });
});

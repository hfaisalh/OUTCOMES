/**
 * shared-beneficiary.test.ts
 *
 * What it does: shows, on invented data, one child living in a home run by one partner and studying Hifz at an institute run by another (DECISIONS 373): who sees what, where the waiting list puts a child, and that only a project's partner can run a cluster.
 * Who calls it: vitest. Depends on: scope.ts, the waiting list (modules/07-beneficiaries/waiting.ts) and the cluster rules (modules/06-projects/clusters.ts).
 */
import { describe, expect, it } from "vitest";
import { applyClusterAction } from "../06-projects/clusters";
import { settlePool } from "../07-beneficiaries/waiting";
import { partnerSlice, type PartnerState } from "./scope";

const cluster = (id: string, partnerId: string, capacity?: number) => ({ id, name: id, label: "", parentId: "", place: "", status: "active" as const, partnerId, ...(capacity === undefined ? {} : { capacity }) });
const home = { id: "home", name: "Home", crmNames: [], partnerIds: ["pk"], itemIds: ["CARE"], clusters: [cluster("aghosh", "pk")] };
const hifz = { id: "hifz", name: "Hifz", crmNames: [], partnerIds: ["mqi"], itemIds: ["HIFZ"], clusters: [cluster("institute", "mqi")] };
const child = { id: "PRS-1", kind: "person" as const, name: "Sample Child", status: "active" as const, area: "North", notes: "private note", dob: "2015-01-01", gender: "female" as const, guardian: "Aunt", guardianRelation: "aunt", placeOfBirth: "x", idNumber: "123", fatherStatus: "deceased" as const, motherStatus: "living" as const, eligibility: "ready" as const, eligibilityNote: "why", partnerId: "pk", partnerRef: "A-7", targetProjectId: "home", memberIds: [] };
const enrolment = (id: string, project: string, clusterId: string, itemId: string) => ({ id, beneficiaryId: "PRS-1", giftProjectId: project, clusterId, itemId, role: "", status: "active" as const, since: "2026-01-01" });
const state = {
  partners: [{ id: "pk", name: "PK" }, { id: "mqi", name: "MQI" }], giftProjects: [home, hifz], register: { records: [child], counters: {} },
  enrolments: { records: [enrolment("EN-1", "home", "aghosh", "CARE"), enrolment("EN-2", "hifz", "institute", "HIFZ")], counter: 2 },
  assignments: { records: [] }, confirmations: { records: [] }, progress: { records: [] }, allocations: { records: [], counter: 0 },
} as unknown as PartnerState;

describe("one child, two partners (DECISIONS 373)", () => {
  it("shows each partner only the enrolment it runs", () => {
    expect(partnerSlice(state, "pk")?.enrolments.map((e) => e.id)).toEqual(["EN-1"]);
    expect(partnerSlice(state, "mqi")?.enrolments.map((e) => e.id)).toEqual(["EN-2"]);
  });
  it("sends the second partner only what it needs to deliver", () => {
    const seen = partnerSlice(state, "mqi")?.beneficiaries[0];
    expect(seen).toMatchObject({ name: "Sample Child", dob: "2015-01-01", guardian: "Aunt", shared: true, partnerId: "", idNumber: "", notes: "", partnerRef: "" });
    expect(seen?.targetProjectId).toBeUndefined();
    expect(JSON.stringify(partnerSlice(state, "mqi"))).not.toMatch(/private note|"home"|aghosh|"pk"/);
  });
  it("tells the home partner nothing about the other institute", () => {
    expect(JSON.stringify(partnerSlice(state, "pk"))).not.toMatch(/institute|HIFZ|"mqi"|"hifz"/);
  });
});

describe("the waiting list and who runs a cluster (DECISIONS 373)", () => {
  const both = { ...home, partnerIds: ["pk", "mqi"], enrolAuto: true as const, clusters: [cluster("aghosh", "pk", 1), cluster("other-home", "mqi", 5)] };
  const waiting = (id: string, partnerId: string) => ({ ...child, id, partnerId, idNumber: id });
  const run = (...people: ReturnType<typeof waiting>[]) => settlePool({ giftProjects: [both], rulesOf: () => undefined, today: "2026-02-01" }, { records: people, counters: {} }, { records: [], counter: 0 });
  it("keeps a child with its own partner's institute, and waits there when it is full", () => {
    const r = run(waiting("PRS-1", "pk"), waiting("PRS-2", "pk"), waiting("PRS-3", "mqi"));
    expect(r.enrolled.map((e) => e.beneficiaryId)).toEqual(["PRS-1", "PRS-3"]);
    expect(r.enrolments.records.map((e) => e.clusterId)).toEqual(["aghosh", "other-home"]);
  });
  it("lets only a partner of the project run a cluster", () => {
    const set = (partnerId: string) => applyClusterAction({ clusters: [cluster("aghosh", "pk")] }, { action: "cluster-set", clusterId: "aghosh", partnerId }, () => 0, ["pk", "mqi"]);
    expect(set("stranger")).toEqual({ error: "Choose a partner that delivers this project." });
    expect(set("mqi")).toMatchObject({ value: { clusters: [{ partnerId: "mqi" }] } });
  });
});

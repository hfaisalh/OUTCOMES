/**
 * partner.test.ts
 *
 * What it does: tests the History a partner sees (DECISIONS 354): that it is built from the partner's own slice, for its own gifts and beneficiaries only, and that for every kind of event it names no person, holds no donor name, email, report link, payment or communication, mentions no other partner, links to no staff screen and says nothing of the sponsor's plan.
 * Who calls it: vitest. Depends on: partner.ts, scope.ts (the partner's slice) and the register rules. Invented names throughout.
 */
import { describe, expect, it } from "vitest";
import { addBeneficiary, emptyRegister } from "../07-beneficiaries/beneficiaries";
import type { Allocation } from "../09-allocation/allocation";
import type { GiftProject, Project } from "../06-projects/projects";
import { partnerSlice, type PartnerState } from "../13-partner-portal/scope";
import { partnerHistory } from "./partner";

const STAFF = "Sam Manager", PARTNER_USER = "Pat Partner", DONOR = "Sample Supporter A", OTHER_DONOR = "Sample Supporter B";
const partner = (id: string, name: string): Project => ({ id, name, reference: `R-${id}` }) as unknown as Project;
const gp = (id: string, partnerIds: string[]): GiftProject => ({ id, name: `Project ${id}`, crmNames: [], partnerIds, notes: "", itemIds: ["ORP"], clusters: [] });
const child = (reg: ReturnType<typeof emptyRegister>, name: string, partnerId: string) => {
  const r = addBeneficiary(reg, "person", { name, partnerId, idNumber: `B-${name}`, dob: "2016-01-01", guardian: "A mother" }, false, "2026-05-30");
  if ("error" in r) throw new Error(r.error);
  return r.value;
};
const END = ["paused", "cancelled", "completed", "beneficiary-left", "unassigned", "released", "moved", "taken-back"] as const;

function build(): { state: PartnerState; mine: string; theirs: string } {
  const register = child(child(emptyRegister(), "Amina Khan", "p1"), "Bilal Ahmed", "p2");
  const [mine, theirs] = register.records.map((b) => b.id) as [string, string];
  const en = (id: string, b: string, p: string) => ({ id, beneficiaryId: b, giftProjectId: p, clusterId: "c", itemId: "ORP", role: "", status: "active" as const, since: "2026-06-01" });
  const alloc = (key: string, enrolmentId: string, more: Partial<Allocation> = {}): Allocation => ({ key, kind: "beneficiary", enrolmentId, outcomeRef: "", giftProjectId: "g1", itemId: "ORP", parts: 1, how: "manual", at: "2026-07-06T09:00:00.000Z", ...more });
  return { mine, theirs, state: {
    itemNames: { ORP: "Orphan Sponsorship" },
    partners: [partner("p1", "Alpha Trust"), partner("p2", "Beta Trust")],
    giftProjects: [gp("g1", ["p1"]), gp("g2", ["p2"])],
    register,
    enrolments: { counter: 2, records: [en("EN-1", mine, "g1"), en("EN-2", theirs, "g2")] },
    assignments: { records: [
      { key: "sub:1", partnerId: "p1", giftProjectId: "g1", itemId: "ORP", parts: 1, how: "manual", at: "2026-07-02T09:00:00.000Z", batch: 1 },
      { key: "sub:2", partnerId: "p2", giftProjectId: "g2", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-02T09:00:00.000Z", batch: 1 },
    ] },
    confirmations: { records: [
      { key: "sub:1", partnerId: "p1", answer: "rejected", at: "2026-07-03T09:00:00.000Z", by: PARTNER_USER, reason: "No room this month" },
      { key: "sub:1", partnerId: "p1", answer: "confirmed", at: "2026-07-05T09:00:00.000Z", by: "Amal Platform, for the partner", reason: "", onBehalf: true },
      { key: "sub:2", partnerId: "p2", answer: "confirmed", at: "2026-07-05T09:00:00.000Z", by: "Other Person", reason: "" },
    ] },
    progress: { records: [
      { key: "sub:1", kind: "phase", id: "basic-details", at: "2026-07-10T09:00:00.000Z", by: PARTNER_USER },
      { key: "sub:1", kind: "reject", id: "review", reason: "The photo is missing", at: "2026-08-12T09:00:00.000Z", by: STAFF },
      { key: "sub:1", kind: "stage", id: "resubmit", at: "2026-08-15T09:00:00.000Z", by: PARTNER_USER },
      { key: "sub:1", kind: "stage", id: "review", at: "2026-08-20T09:00:00.000Z", by: STAFF },
      { key: "sub:1", kind: "stage", id: "report", at: "2026-09-01T09:00:00.000Z", by: STAFF },
      { key: "sub:1", kind: "stage", id: "complete", at: "2026-09-02T09:00:00.000Z", by: STAFF },
      { key: "sub:1", kind: "stage", id: "feedback", at: "2026-09-10T09:00:00.000Z", by: STAFF },
      { key: "p1|1", kind: "batch", id: "closed", at: "2026-09-12T09:00:00.000Z", by: STAFF },
      { key: "sub:2", kind: "phase", id: "basic-details", at: "2026-07-10T09:00:00.000Z", by: "Other Person" },
    ] },
    allocations: { counter: 0, records: [
      alloc("sub:1", "EN-1"),
      ...END.map((r, i): Allocation => alloc("sub:1", "EN-1", { at: `2026-0${i + 1}-02T09:00:00.000Z`, to: `2026-0${i + 1}-20`, endReason: r })),
      alloc("sub:2", "EN-2"),
    ] } as never,
  } };
}

const slice = () => { const b = build(); return { ...b, slice: partnerSlice(b.state, "p1")! }; };

describe("a partner's own History", () => {
  it("is built for its own gift and its own beneficiary, and for nothing else", () => {
    const { slice: s, mine, theirs } = slice();
    expect(partnerHistory(s, "gift", "sub:1")?.events.length).toBeGreaterThan(3);
    expect(partnerHistory(s, "beneficiary", mine)?.events.length).toBeGreaterThan(3);
    expect(partnerHistory(s, "gift", "sub:2")).toBeUndefined(); // another partner's gift
    expect(partnerHistory(s, "beneficiary", theirs)).toBeUndefined(); // another partner's beneficiary
    expect(partnerHistory(s, "gift", "nope")).toBeUndefined();
  });
  it("holds the partner's own work: assigned, its answer, allocation, phases, review and the reason a job was sent back", () => {
    const { slice: s } = slice();
    const text = partnerHistory(s, "gift", "sub:1")!.events.map((e) => e.text).join("\n");
    expect(text).toContain("Assigned to");
    expect(text).toContain("rejected the gift: No room this month");
    expect(text).toContain("Phase done: Basic details");
    expect(text).toContain("Sent back to the partner: The photo is missing");
    expect(text).toContain("Allocated to Amina Khan");
  });
  it("names no person, for every kind of event: the organisation's steps say so, the partner's own say nothing of who", () => {
    const { slice: s, mine } = slice();
    for (const t of [partnerHistory(s, "gift", "sub:1")!, partnerHistory(s, "beneficiary", mine)!]) {
      for (const e of t.events) expect(["", "the organisation"], `${e.stage}: ${e.text}`).toContain(e.who);
      expect(t.events.some((e) => e.who === "the organisation")).toBe(true);
    }
    const all = JSON.stringify([partnerHistory(s, "gift", "sub:1"), partnerHistory(s, "beneficiary", mine)]);
    for (const secret of [STAFF, PARTNER_USER, "Other Person", "Amal Platform, for the partner"]) expect(all, secret).not.toContain(secret);
  });
  it("holds no donor, email, report link, payment, report, feedback, completion or communication, and mentions no other partner", () => {
    const { slice: s, mine } = slice();
    for (const t of [partnerHistory(s, "gift", "sub:1")!, partnerHistory(s, "beneficiary", mine)!]) {
      for (const stage of ["gift", "payment", "report", "complete", "feedback", "communication", "renewal"]) expect(t.events.map((e) => e.stage), stage).not.toContain(stage);
      expect(t.notes).toEqual([]);
      const all = JSON.stringify(t);
      for (const secret of [DONOR, OTHER_DONOR, "@", "token", "https://", "Beta Trust", "Bilal Ahmed", "sponsor ", "Sponsor ", "report was sent", "Feedback"]) expect(all, secret).not.toContain(secret);
      expect(t.events.every((e) => e.link === undefined)).toBe(true); // a link opens a staff screen
    }
  });
  it("says nothing of the sponsor's plan when an allocation ended, whatever the reason", () => {
    const { slice: s } = slice();
    const ended = partnerHistory(s, "gift", "sub:1")!.events.filter((e) => e.stage === "release");
    expect(ended).toHaveLength(END.length);
    for (const e of ended) expect(e.text, e.text).not.toMatch(/plan|paused|cancelled/i);
    expect(ended.map((e) => e.text).join("\n")).toContain("The gift stopped, so the place was released");
  });
  it("uses no change log, so a partner is never given who took a step", () => {
    const { slice: s } = slice();
    expect(partnerHistory(s, "gift", "sub:1")!.events.every((e) => e.source === "record")).toBe(true);
  });
  it("gives a beneficiary its own registration and enrolment", () => {
    const { slice: s, mine } = slice();
    const text = partnerHistory(s, "beneficiary", mine)!.events.map((e) => e.text).join("\n");
    expect(text).toContain("Registered");
    expect(text).toContain("Enrolled for");
  });
});

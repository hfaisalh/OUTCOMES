/** lifecycle.test.ts: renewals keep their beneficiary, and what happens when a beneficiary ends (DECISIONS 340). Invented data only. */
import { describe, expect, it } from "vitest";
import type { Allocation } from "./allocation.js";
import { keptFor, keptPlaces, needsPerson } from "./lifecycle.js";

const rec = (key: string, over: Partial<Allocation> = {}): Allocation => ({ key, kind: "beneficiary", enrolmentId: "EN-1", outcomeRef: "", giftProjectId: "gp", itemId: "I10", parts: 3, how: "auto", at: "2026-01-02T00:00:00Z", ...over });
const who = (key: string) => (key === "sub:A" ? { supporterId: "S1", itemId: "I10" } : key === "sub:B" ? { supporterId: "S2", itemId: "I10" } : undefined);

describe("places kept for a sponsor who may renew", () => {
  it("keeps the place of a completed plan for the renewal days, then lets it go", () => {
    const records = [rec("sub:A", { to: "2026-11-01", endReason: "completed" })];
    expect(keptPlaces(records, who, "2026-11-20", 60)).toEqual([{ enrolmentId: "EN-1", supporterId: "S1", itemId: "I10", until: "2026-12-31" }]);
    expect(keptPlaces(records, who, "2026-12-31", 60)).toHaveLength(1); // the last day is still kept
    expect(keptPlaces(records, who, "2027-01-01", 60)).toEqual([]);
  });
  it("keeps nothing for a plan that was cancelled, released, paused, or whose beneficiary left", () => {
    for (const endReason of ["cancelled", "released", "paused", "beneficiary-left", "unassigned"] as const) expect(keptPlaces([rec("sub:A", { to: "2026-11-20", endReason })], who, "2026-11-21", 60)).toEqual([]);
  });
  it("ignores an allocation that is still running, an outcome, and a gift whose sponsor is unknown", () => {
    expect(keptPlaces([rec("sub:A"), rec("sub:A", { kind: "outcome", to: "2026-11-20", endReason: "completed" }), rec("sub:Z", { to: "2026-11-20", endReason: "completed" })], who, "2026-11-21", 60)).toEqual([]);
  });
  it("tells a gift which places are kept for it and which for others", () => {
    const kept = [{ enrolmentId: "EN-1", supporterId: "S1", itemId: "I10", until: "x" }, { enrolmentId: "EN-2", supporterId: "S2", itemId: "I10", until: "x" }, { enrolmentId: "EN-3", supporterId: "S1", itemId: "I99", until: "x" }];
    const r = keptFor(kept, "S1", "I10");
    expect([...r.mine]).toEqual(["EN-1"]);
    expect([...r.others].sort()).toEqual(["EN-2", "EN-3"]); // the same sponsor for another benefit is someone else's place for this gift
  });
});

describe("a beneficiary who ends", () => {
  const left = [rec("sub:A", { to: "2026-11-01", endReason: "beneficiary-left" })];
  it("makes the gift wait for a person when the benefit's type says unallocated, and only then", () => {
    expect(needsPerson(left, "sub:A", "unallocated")).toBe(true);
    expect(needsPerson(left, "sub:A", "reallocate")).toBe(false);
    expect(needsPerson(left, "sub:A", undefined)).toBe(false);
  });
  it("does not wait when the last place ended for another reason, or the gift holds a place again", () => {
    expect(needsPerson([rec("sub:A", { to: "2026-11-01", endReason: "completed" })], "sub:A", "unallocated")).toBe(false);
    expect(needsPerson([...left, rec("sub:A", { enrolmentId: "EN-2" })], "sub:A", "unallocated")).toBe(false);
  });
});

/**
 * shared-work.test.ts
 *
 * What it does: tests that a shared outcome is one piece of work (DECISIONS 342): collecting until funded, started the day it was funded, a step recorded once under the lead and shown on every gift, and older outcomes untouched. Invented data only.
 * Who calls it: vitest. Depends on: shared-work.ts, and the Progress rules it feeds.
 */
import { describe, expect, it } from "vitest";
import type { Allocation } from "./allocation.js";
import { donorNote, leadOf, sharedWork, workAllocations, workProgress } from "./shared-work.js";
import { progressContext, standings } from "../12-progress/context.js";
import { applyProgressAction, emptyProgress } from "../12-progress/progress.js";
import type { FrameworkTemplate } from "../02-project-rules/categories.js";

const out = (key: string, at: string, over: Partial<Allocation> = {}): Allocation => ({ key, kind: "outcome", enrolmentId: "", outcomeRef: "OUT-0001", giftProjectId: "gp", itemId: "I11", parts: 1, how: "auto", at, pooled: true, ...over });
const whole3 = () => 3;
const fw = { id: "wf", stages: [{ id: "build", label: "Build", days: 30 }], approve: false, feedback: false } as unknown as FrameworkTemplate;

describe("which outcomes are shared work", () => {
  it("is collecting until the units, in the order they came, reach the whole, and then starts the day the last unit arrived", () => {
    const two = [out("G1", "2026-11-01T00:00:00Z"), out("G2", "2026-11-05T00:00:00Z")];
    expect(sharedWork(two, whole3)["G1"]).toMatchObject({ lead: "G1", held: 2, whole: 3, members: ["G1", "G2"] });
    expect(sharedWork(two, whole3)["G1"]?.fundedAt).toBeUndefined();
    const three = [...two, out("G3", "2026-11-09T00:00:00Z")];
    expect(sharedWork(three, whole3)["G2"]?.fundedAt).toBe("2026-11-09T00:00:00Z");
    expect(sharedWork(three, whole3)["G3"]?.lead).toBe("G1");
  });
  it("leaves an older outcome, one gift to one outcome, alone", () => {
    expect(sharedWork([out("G1", "2026-11-01T00:00:00Z", { pooled: undefined })], whole3)).toEqual({});
  });
  it("stays funded when a gift in it stops later", () => {
    const three = [out("G1", "2026-11-01T00:00:00Z"), out("G2", "2026-11-05T00:00:00Z", { to: "2026-12-01", endReason: "cancelled" }), out("G3", "2026-11-09T00:00:00Z")];
    expect(sharedWork(three, whole3)["G1"]).toMatchObject({ fundedAt: "2026-11-09T00:00:00Z", held: 2 });
  });
});

describe("what Progress sees", () => {
  const three = [out("G1", "2026-11-01T00:00:00Z"), out("G2", "2026-11-05T00:00:00Z"), out("G3", "2026-11-09T00:00:00Z")];
  it("gives a collecting outcome no allocation, and a funded one the day it was funded for every gift", () => {
    const early = sharedWork(three.slice(0, 2), whole3);
    expect(workAllocations(three.slice(0, 2), early)).toEqual([]);
    const full = sharedWork(three, whole3);
    expect(workAllocations(three, full).map((p) => p.at)).toEqual(["2026-11-09T00:00:00Z", "2026-11-09T00:00:00Z", "2026-11-09T00:00:00Z"]);
  });
  it("shows a step recorded under the lead on every gift, and never copies a batch record", () => {
    const full = sharedWork(three, whole3);
    const recs = [{ key: "G1", kind: "phase", id: "build", at: "2026-11-20T00:00:00Z", by: "S" }, { key: "trust|1", kind: "batch", id: "closed", at: "x", by: "S" }];
    expect(workProgress(recs, full).map((r) => r.key)).toEqual(["G1", "trust|1", "G2", "G3"]);
    expect(leadOf(full, "G3")).toBe("G1");
    expect(leadOf(full, "Z")).toBe("Z");
  });
  it("starts the work when funded, takes a step once for every gift, and shows it on all three", () => {
    const input = (allocations: Allocation[], shared: ReturnType<typeof sharedWork>) => ({ shared, assignments: ["G1", "G2", "G3"].map((k) => ({ key: k, partnerId: "trust", at: "2026-11-01T00:00:00Z" })), allocations, frameworkOf: () => "wf", frameworks: [fw], sizeOf: () => 10, today: "2026-12-01" });
    // two gifts of three units: still collecting, so nothing is allocated for Progress
    const collecting = standings(input(three.slice(0, 2), sharedWork(three.slice(0, 2), whole3)), []);
    expect(collecting.filter((s) => s.allocated)).toEqual([]);
    // funded: all three are in Progress, due 30 days after the funding day
    const shared = sharedWork(three, whole3);
    const before = standings(input(three, shared), []);
    expect(before.map((s) => s.allocated)).toEqual([true, true, true]);
    expect(before[0]?.next?.due).toBe("2026-12-09");
    // the partner's work is marked on the LAST gift: it is recorded once, under the lead, and shows on all
    const ctx = progressContext(input(three, shared));
    const r = applyProgressAction(ctx, emptyProgress(), { action: "prg-next", key: "G3" }, "Sam", "2026-11-25T10:00:00Z");
    expect("value" in r! && r.value.records.map((x) => x.key)).toEqual(["G1"]);
    const after = standings(input(three, shared), "value" in r! ? r.value.records : []);
    expect(after.map((s) => s.steps[0]?.done)).toEqual([true, true, true]);
  });
});

describe("what the donor is told", () => {
  it("says the gift helped fund an outcome with others, and nothing about who", () => {
    const full = sharedWork([out("G1", "2026-11-01T00:00:00Z"), out("G2", "2026-11-05T00:00:00Z"), out("G3", "2026-11-09T00:00:00Z")], whole3);
    expect(donorNote(full["G2"])).toBe("Your gift helped fund this outcome together with 2 other gifts.");
    expect(donorNote(undefined)).toBe("");
  });
});

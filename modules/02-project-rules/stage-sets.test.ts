/**
 * stage-sets.test.ts
 *
 * What it does: shows a workflow being started from a ready-made set of sections (DECISIONS 471).
 * Who calls it: vitest. Depends on: stage-sets.ts.
 */
import { describe, expect, it } from "vitest";
import type { FrameworkTemplate } from "./categories";
import { applyStageSet, STAGE_SETS } from "./stage-sets";

const wf = (over: Partial<FrameworkTemplate> = {}): FrameworkTemplate => ({ id: "pump", name: "Water pump", unit: "pump", cycle: "on_delivery", reportType: "Completion report", unitsPerBeneficiary: 1, ...over } as FrameworkTemplate);

describe("the ready-made sets", () => {
  it("are a simple one, one in the words Salesforce uses for a delivery, and four in the stages a field team tracks", () => {
    expect(STAGE_SETS.map((x) => x.id)).toEqual(["simple", "evidence", "house", "pump", "livelihood", "distribution"]);
    expect(STAGE_SETS[1]!.stages.map((x) => x.label)).toEqual(["Plate confirmed", "Ordered", "Evidence in", "Evidence verified"]);
  });
  it("each tell the donor something at every section, and ask for a photo where the work is shown", () => {
    for (const set of STAGE_SETS) expect(set.stages.every((x) => x.tell !== "" && x.days >= 0)).toBe(true);
    expect(STAGE_SETS[1]!.stages.find((x) => x.id === "evidence-in")!.photo).toBe(true);
  });
});

describe("the field sets (DECISIONS 532)", () => {
  const set = (id: string) => STAGE_SETS.find((x) => x.id === id)!;
  it("follow a house through its building stages to a handover, with a photo at each building stage", () => {
    expect(set("house").stages.map((x) => x.label)).toEqual(["Survey", "Approval", "Foundation", "Walls", "Roof", "Plaster", "Plumbing and electrics", "Paint and finish", "Handover"]);
    expect(set("house").stages.filter((x) => !x.photo).map((x) => x.id)).toEqual(["approval"]);
  });
  it("ask for what a pumps team records: the GPS point, the depth and the plate name", () => {
    const needs = set("pump").stages.flatMap((x) => x.needs);
    expect(needs).toEqual(expect.arrayContaining(["GPS location", "Depth", "Plate name"]));
  });
  it("end every set on a section that cannot be paused, and never share a section id inside a set", () => {
    for (const x of STAGE_SETS) { expect(x.stages.at(-1)!.canPause).toBe(false); expect(new Set(x.stages.map((k) => k.id)).size).toBe(x.stages.length); }
  });
  it("judge a distribution by what the place sends back", () => {
    expect(set("distribution").stages.at(-1)!.needs).toEqual(["Photos", "Videos", "Bills"]);
  });
});

describe("starting a workflow from a set", () => {
  it("gives a workflow with no sections the set's sections", () => {
    const r = applyStageSet([wf()], "pump", "evidence");
    expect("frameworks" in r && r.frameworks[0]!.stages!.map((x) => x.id)).toEqual(["plate-confirmed", "ordered", "evidence-in", "evidence-verified"]);
  });
  it("gives a copy, so changing one workflow's sections never changes the set", () => {
    const r = applyStageSet([wf()], "pump", "evidence");
    if ("frameworks" in r) r.frameworks[0]!.stages![0]!.needs.push("Something else");
    expect(STAGE_SETS[1]!.stages[0]!.needs).toEqual(["Plate name"]);
  });
  it("is refused for a workflow that already has sections, so gifts in progress are not disturbed", () => {
    const has = wf({ stages: [{ id: "x", label: "Existing", days: 5, needs: [], photo: false, canPause: true, tell: "" }] });
    expect("error" in applyStageSet([has], "pump", "evidence")).toBe(true);
  });
  it("is refused for a workflow or a set that is not there", () => {
    expect("error" in applyStageSet([wf()], "nope", "evidence")).toBe(true);
    expect("error" in applyStageSet([wf()], "pump", "nope")).toBe(true);
  });
});

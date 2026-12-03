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
  it("are a simple one and one in the words Salesforce uses for a delivery", () => {
    expect(STAGE_SETS.map((x) => x.id)).toEqual(["simple", "evidence"]);
    expect(STAGE_SETS[1]!.stages.map((x) => x.label)).toEqual(["Plate confirmed", "Ordered", "Evidence in", "Evidence verified"]);
  });
  it("each tell the donor something at every section, and ask for a photo where the work is shown", () => {
    for (const set of STAGE_SETS) expect(set.stages.every((x) => x.tell !== "" && x.days >= 0)).toBe(true);
    expect(STAGE_SETS[1]!.stages.find((x) => x.id === "evidence-in")!.photo).toBe(true);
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

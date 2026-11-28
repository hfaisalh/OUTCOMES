/**
 * flow-steps.test.ts
 *
 * What it does: tests the words of the workflow chart (DECISIONS 347): the ten steps in order, stages and processes as agreed, and that every step can be traced to code that exists and decisions that are in the record, so the chart cannot claim what the engine does not do. It also keeps the words free of figures and of anything a report template decides.
 * Who calls it: vitest. Depends on: flow-steps.ts and docs/DECISIONS.md.
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLOW_STEPS, stepsOfPanel, stepsToRead } from "./flow-steps";

const decisions = readFileSync("docs/DECISIONS.md", "utf8");
const known = new Set<number>();
for (const m of decisions.matchAll(/^(?:#+\s*)?(\d{1,3})[.\s(:]/gm)) known.add(Number(m[1]));
for (const m of decisions.matchAll(/^\s*(\d{1,3})\. \*\*/gm)) known.add(Number(m[1]));

describe("the steps of the chart", () => {
  it("are ten, in the order a gift travels, with Assignment, Confirmation and Review as processes", () => {
    expect(FLOW_STEPS.map((s) => s.title)).toEqual(["Gift", "Work order", "Assignment", "Confirmation", "Allocation", "Delivery", "Review", "Report", "Complete", "Feedback"]);
    expect(FLOW_STEPS.filter((s) => s.kind === "process").map((s) => s.id)).toEqual(["assign", "confirm", "review"]);
  });
  it("say which steps are not built, and which workflow switch turns a step off", () => {
    expect(FLOW_STEPS.filter((s) => !s.built).map((s) => s.id)).toEqual(["feedback"]);
    expect(FLOW_STEPS.filter((s) => s.flag).map((s) => [s.id, s.flag])).toEqual([["review", "approve"], ["feedback", "feedback"]]);
  });
  it("name code that exists and decisions that are in the record", () => {
    for (const s of FLOW_STEPS) {
      expect(s.code.length, `${s.id} names no code`).toBeGreaterThan(0);
      for (const c of s.code) expect(existsSync(c), `${s.id}: ${c} does not exist`).toBe(true);
      const nums = (s.decisions.match(/\d+/g) ?? []).map(Number);
      expect(nums.length, `${s.id} names no decision`).toBeGreaterThan(0);
      for (const n of nums) expect(known.has(n), `${s.id}: DECISIONS ${n} is not in the record`).toBe(true);
    }
  });
  it("keep their short lines short enough to hang on the chart", () => {
    for (const s of FLOW_STEPS) for (const l of [...s.above, ...s.below]) expect(l.length, `${s.id}: "${l}"`).toBeLessThanOrEqual(26);
    for (const s of FLOW_STEPS) { expect(s.above.length).toBeLessThanOrEqual(4); expect(s.below.length).toBeLessThanOrEqual(4); }
  });
  it("hold no figures and never fix what a report template says", () => {
    const all = FLOW_STEPS.flatMap((s) => [s.is, ...s.rules, ...s.needs, s.wrong, ...s.above, ...s.below]).join(" ");
    expect(all).not.toMatch(/\d/);
    expect(all).not.toMatch(/—/); // no em dash
    for (const id of ["report", "feedback"]) expect(FLOW_STEPS.find((s) => s.id === id)?.rules.join(" ")).toContain("template");
  });
  it("do not make an agreement or the partner's answer something the work waits for", () => {
    const needs = FLOW_STEPS.flatMap((s) => s.needs).join(" ").toLowerCase();
    expect(needs).not.toContain("agreement");
    expect(FLOW_STEPS.find((s) => s.id === "assign")?.rules.join(" ")).toContain("never required");
    expect(FLOW_STEPS.find((s) => s.id === "confirm")?.rules.join(" ")).toContain("carries on while it waits");
  });
  it("share a panel where one panel holds two steps, and read the repeat through Report", () => {
    expect(stepsOfPanel(4).map((s) => s.id)).toEqual(["allocate", "delivery"]);
    expect(stepsOfPanel(6).map((s) => s.id)).toEqual(["report", "complete"]);
    expect(stepsToRead(8).map((s) => s.id)).toEqual(["report"]);
    expect(stepsToRead(0)).toEqual([]);
  });
});

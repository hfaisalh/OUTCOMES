/**
 * stage-tracker.test.ts
 *
 * What it does: checks the steps shown for a gift's stage (DECISIONS 404).
 * Who calls it: npm test. Depends on: stage-tracker.ts.
 */

import { describe, expect, it } from "vitest";
import { STEPS, stageTracker } from "./stage-tracker";

describe("the stage tracker", () => {
  it("marks earlier steps done, the current one now and the rest to come", () => {
    const html = stageTracker({ stage: "assignment", note: "Assigned to Partner A" });
    expect(html.match(/class="done"/g)).toHaveLength(2);
    expect(html.match(/class="next"/g)).toHaveLength(STEPS.length - 3);
    expect(html).toContain('class="now" aria-current="step"');
    expect(html).toContain("Stage 3 of 9");
    expect(html).toContain("Assigned to Partner A");
  });
  it("shows nothing for a gift with no stage", () => {
    expect(stageTracker({ stage: null, note: "" })).toBe("");
  });
});

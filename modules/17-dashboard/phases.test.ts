/**
 * phases.test.ts
 *
 * What it does: examples of where a gift stands in the river's last three phases (DECISIONS 434). Invented gifts only.
 * Who calls it: npm test. Depends on: phases.ts.
 */

import { describe, expect, it } from "vitest";
import { NOT_THERE, phasesOf, RIVER_COLUMNS, RIVER_HEADS, WAITING_PARTNER, type GiftFacts } from "./phases.js";

const gift = (over: Partial<GiftFacts> = {}): GiftFacts => ({ accepted: false, started: false, phasesDone: false, needsReview: true, reviewed: false, reported: false, ...over });

describe("the five phases of the river", () => {
  it("has a heading and a column for each: Gift, Benefit, Assigned, Delivered, Complete", () => {
    expect(RIVER_HEADS).toEqual(["Gift", "Benefit", "Assigned", "Delivered", "Complete"]);
    expect(RIVER_COLUMNS.length).toBe(5);
  });
  it("is assigned only once the partner has accepted", () => {
    expect(phasesOf(gift())[0]).toBe(NOT_THERE); // no partner: its band ends at Benefit
    expect(phasesOf(gift({ partner: "Sample Care Partners" }))[0]).toBe(WAITING_PARTNER);
    expect(phasesOf(gift({ partner: "Sample Care Partners", accepted: true }))[0]).toBe("Sample Care Partners");
  });
  it("is delivered when the partner's work is done and the organisation has approved it", () => {
    const on = { partner: "P", accepted: true };
    expect(phasesOf(gift(on))[1]).toBe(NOT_THERE); // accepted, not begun: its band ends at the partner
    expect(phasesOf(gift({ ...on, started: true }))[1]).toBe("In delivery");
    expect(phasesOf(gift({ ...on, started: true, phasesDone: true }))[1]).toBe("Waiting for approval");
    expect(phasesOf(gift({ ...on, started: true, phasesDone: true, reviewed: true }))[1]).toBe("Delivered");
  });
  it("is delivered without an approval when its workflow asks for no review", () => {
    expect(phasesOf(gift({ partner: "P", accepted: true, started: true, phasesDone: true, needsReview: false }))[1]).toBe("Delivered");
  });
  it("is complete once a report has gone to the donor", () => {
    expect(phasesOf(gift())[2]).toBe(NOT_THERE);
    expect(phasesOf(gift({ reported: true }))[2]).toBe("Reported to the donor");
  });
});

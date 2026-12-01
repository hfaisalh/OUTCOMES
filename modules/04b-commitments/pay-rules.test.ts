/**
 * pay-rules.test.ts
 *
 * What it does: shows how the payment rules are read and changed (DECISIONS 395). Tests double as examples.
 * Who calls it: vitest. Depends on: pay-rules.ts.
 */
import { describe, expect, it } from "vitest";
import { payRulesOf, setPayRule, USUAL } from "./pay-rules";

describe("the payment rules", () => {
  it("are the usual ones until an organisation changes them", () => {
    expect(payRulesOf(undefined)).toEqual(USUAL);
    expect(payRulesOf({ activeDays: 60, joinParts: false })).toEqual({ ...USUAL, activeDays: 60, joinParts: false });
  });
  it("ignore a saved value outside its limits", () => {
    expect(payRulesOf({ activeDays: 5000, holdDays: -1 })).toEqual(USUAL);
  });
  it("keep a change, forget it when set back, and refuse a bad one", () => {
    expect(setPayRule({}, "holdDays", 10)).toEqual({ value: { holdDays: 10 } });
    expect(setPayRule({ holdDays: 10 }, "holdDays", 7)).toEqual({ value: {} });
    expect(setPayRule({}, "joinParts", false)).toEqual({ value: { joinParts: false } });
    for (const [key, v] of [["holdDays", 7.5], ["holdDays", 61], ["joinParts", "no"], ["somethingElse", 1]] as const) expect(setPayRule({}, key, v)).toHaveProperty("error");
  });
});

/**
 * reps.test.ts
 *
 * What it does: examples of the rep register rules (DECISIONS 504), with invented reps only.
 * Who calls it: vitest. Depends on: reps.ts.
 */

import { describe, expect, it } from "vitest";
import { CAUTION_OPEN, mayChoose, repOfLine, repsSeen, sortedReps, standingOf, type Rep } from "./reps";

const amina: Rep = { id: "C-101", name: "Amina Sample", standing: "trusted", firstSeen: "2026-12-01" };

describe("the rep register", () => {
  it("adds a rep the first time a gift carries their contact ID, as Trusted", () => {
    const r = repsSeen([], [{ repId: "C-101", repName: "Amina Sample" }], "2026-12-04");
    expect(r.changed).toBe(true);
    expect(r.reps).toEqual([{ id: "C-101", name: "Amina Sample", standing: "trusted", firstSeen: "2026-12-04" }]);
  });

  it("leaves a gift with no rep alone: not every gift comes through a rep", () => {
    expect(repsSeen([amina], [{}, { repId: "", repName: "" }], "2026-12-04")).toEqual({ reps: [amina], changed: false });
  });

  it("does not make a rep from a name with no contact ID", () => {
    expect(repsSeen([], [{ repName: "Typed Name" }], "2026-12-04").reps).toEqual([]);
  });

  it("makes one rep for many gifts, and follows the CRM when the name is corrected", () => {
    const r = repsSeen([amina], [{ repId: "C-101", repName: "Amina Sample" }, { repId: "C-101", repName: "Amina B Sample" }], "2026-12-04");
    expect(r.reps).toEqual([{ ...amina, name: "Amina B Sample" }]);
    expect(r.changed).toBe(true);
  });

  it("keeps a rep's standing and first day when they are seen again", () => {
    const saved: Rep = { ...amina, standing: "caution" };
    expect(repsSeen([saved], [{ repId: "C-101", repName: "Amina Sample" }], "2026-12-09")).toEqual({ reps: [saved], changed: false });
  });

  it("finds the rep a gift names, and sorts the list by name", () => {
    const bilal: Rep = { id: "C-050", name: "Bilal Sample", standing: "trusted", firstSeen: "2026-12-02" };
    expect(repOfLine([amina, bilal], { repId: "C-050" })).toEqual(bilal);
    expect(repOfLine([amina], {})).toBeUndefined();
    expect(sortedReps([bilal, amina]).map((r) => r.name)).toEqual(["Amina Sample", "Bilal Sample"]);
  });
});

describe("the standing", () => {
  it("is Trusted for everyone while Caution is not open", () => {
    expect(CAUTION_OPEN).toBe(false);
    expect(mayChoose("trusted")).toBe(true);
    expect(mayChoose("caution")).toBe(false);
    expect(standingOf({ standing: "caution" })).toBe("trusted");
    expect(standingOf(undefined)).toBe("trusted");
  });
});

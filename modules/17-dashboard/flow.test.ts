/**
 * flow.test.ts
 *
 * What it does: examples of the river chart's and the monthly bars' numbers (DECISIONS 406).
 * Who calls it: npm test. Depends on: flow.ts.
 */

import { describe, expect, it } from "vitest";
import { flow, lastMonths, monthStack, OTHER_BENEFITS } from "./flow.js";

const row = (source: string, benefit: string, stage: string) => ({ source, benefit, stage });

describe("the river", () => {
  const f = flow([row("Recurring", "Orphan", "Waiting"), row("Recurring", "Orphan", "Allocated"), row("One payment", "Pump", "Waiting"), row("One payment", "Goat", "Waiting")], ["Waiting", "Allocated"], 2);
  it("counts every gift once in each column", () => {
    for (const col of [0, 1, 2]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(4);
    expect(f.links.reduce((t, l) => t + l.value, 0)).toBe(8);
  });
  it("names the largest benefits and folds the rest, which comes last", () => {
    expect(f.nodes.filter((n) => n.col === 1).map((n) => n.label)).toEqual(["Orphan", "Goat", OTHER_BENEFITS]);
  });
  it("says what Other benefits holds, with each count (DECISIONS 410)", () => {
    expect(f.other).toEqual([{ label: "Pump", value: 1 }]);
  });
  it("keeps the stages in the order given and leaves out empty ones", () => {
    expect(flow([row("a", "b", "Allocated")], ["Waiting", "Allocated"]).nodes.filter((n) => n.col === 2).map((n) => n.label)).toEqual(["Allocated"]);
  });
});

describe("the monthly bars", () => {
  it("lists months oldest first, across a new year", () => {
    expect(lastMonths("2026-02-10", 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
  it("stacks each month by benefit", () => {
    const s = monthStack([{ day: "2026-01-05", benefit: "Pump" }, { day: "2026-02-05", benefit: "Pump" }, { day: "2026-02-06", benefit: "Goat" }, { day: "2020-01-01", benefit: "Pump" }], "2026-02-10", 2, 1);
    expect(s.series).toEqual([{ label: "Pump", values: [1, 1] }, { label: OTHER_BENEFITS, values: [0, 1] }]);
  });
});

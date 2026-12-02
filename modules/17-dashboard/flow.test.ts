/**
 * flow.test.ts
 *
 * What it does: examples of the river chart's and the monthly bars' numbers (DECISIONS 406).
 * Who calls it: npm test. Depends on: flow.ts.
 */

import { describe, expect, it } from "vitest";
import { flow, lastMonths, monthStack, NO_PARTNER, OTHER_BENEFITS, OTHER_PARTNERS } from "./flow.js";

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
    expect(f.other).toEqual([{ label: "Pump", value: 1, keys: [] }]);
  });
  it("keeps the stages in the order given and leaves out empty ones", () => {
    expect(flow([row("a", "b", "Allocated")], ["Waiting", "Allocated"]).nodes.filter((n) => n.col === 2).map((n) => n.label)).toEqual(["Allocated"]);
  });
});

describe("the river by value (DECISIONS 411)", () => {
  const v = (source: string, benefit: string, stage: string, weight: number) => ({ source, benefit, stage, weight });
  const f = flow([v("Recurring", "Orphan", "Waiting", 300), v("One payment", "Pump", "Waiting", 900), v("One payment", "Goat", "Allocated", 50), v("One payment", "Goat", "Waiting", 40)], ["Waiting", "Allocated"], 2);
  it("sums the value in every column, so each column adds up to the total value", () => {
    expect(f.total).toBe(1290);
    for (const col of [0, 1, 2]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(1290);
  });
  it("names the benefits with the most value, not the most gifts, and folds the rest by value", () => {
    expect(f.nodes.filter((n) => n.col === 1).map((n) => [n.label, n.value])).toEqual([["Pump", 900], ["Orphan", 300], [OTHER_BENEFITS, 90]]);
    expect(f.other).toEqual([{ label: "Goat", value: 90, keys: [] }]);
  });
  it("leaves a gift with no value paid out of the bands", () => {
    expect(flow([v("a", "b", "Waiting", 0)], ["Waiting"]).links).toEqual([]);
  });
});

describe("opening the gifts behind the river (DECISIONS 412)", () => {
  const k = (source: string, benefit: string, stage: string, key: string) => ({ source, benefit, stage, key });
  const f = flow([k("Recurring", "Orphan", "Waiting", "sub:1"), k("One payment", "Orphan", "Allocated", "a"), k("One payment", "Pump", "Waiting", "b"), k("One payment", "Goat", "Waiting", "c")], ["Waiting", "Allocated"], 1);
  it("keeps the keys of the gifts in each block and band", () => {
    expect(f.nodes.find((n) => n.label === "Orphan")?.keys).toEqual(["sub:1", "a"]);
    expect(f.nodes.find((n) => n.label === "One payment")?.keys).toEqual(["a", "b", "c"]);
    const at = (l: string) => f.nodes.findIndex((n) => n.label === l);
    expect(f.links.find((l) => l.from === at("One payment") && l.to === at(OTHER_BENEFITS))?.keys).toEqual(["b", "c"]);
  });
  it("keeps the keys of each benefit folded into Other benefits", () => {
    expect(f.other).toEqual([{ label: "Goat", value: 1, keys: ["c"] }, { label: "Pump", value: 1, keys: ["b"] }]);
  });
});

describe("the river with partners (DECISIONS 422)", () => {
  const r = (partner: string | undefined, stage: string) => ({ source: "One payment", benefit: "Pump", stage, ...(partner ? { partner } : {}) });
  const f = flow([r("A", "Waiting"), r("A", "Done"), r("B", "Done"), r("C", "Done"), r(undefined, "Waiting")], ["Waiting", "Done"], 5, 2);
  it("puts the partners in a third column and where each stands in a fourth", () => {
    expect(f.nodes.filter((n) => n.col === 2).map((n) => [n.label, n.value])).toEqual([["A", 2], ["B", 1], [NO_PARTNER, 1], [OTHER_PARTNERS, 1]]);
    expect(f.nodes.filter((n) => n.col === 3).map((n) => n.label)).toEqual(["Waiting", "Done"]);
  });
  it("still counts every gift once in each column", () => {
    for (const col of [0, 1, 2, 3]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(5);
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

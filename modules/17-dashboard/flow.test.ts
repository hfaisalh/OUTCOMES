/**
 * flow.test.ts
 *
 * What it does: examples of the river chart's and the monthly bars' numbers (DECISIONS 406).
 * Who calls it: npm test. Depends on: flow.ts.
 */

import { describe, expect, it } from "vitest";
import { flow, lastMonths, monthStack, OTHER_BENEFITS, OTHER_PARTNERS, type FlowColumn } from "./flow.js";

// Three columns: how it is paid (names, all kept), the benefit (the largest kept), and a column of steps.
const cols = (keep: number): FlowColumn[] => [{}, { keep, other: OTHER_BENEFITS }, { steps: ["Waiting", "Allocated"] }];
const row = (source: string, benefit: string, stage: string, more: { weight?: number; key?: string } = {}) => ({ at: [source, benefit, stage], ...more });

describe("the river", () => {
  const f = flow([row("Recurring", "Orphan", "Waiting"), row("Recurring", "Orphan", "Allocated"), row("One payment", "Pump", "Waiting"), row("One payment", "Goat", "Waiting")], cols(2));
  it("counts every gift once in each column", () => {
    for (const col of [0, 1, 2]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(4);
    expect(f.links.reduce((t, l) => t + l.value, 0)).toBe(8);
  });
  it("names the largest benefits and folds the rest, which comes last and is drawn quiet", () => {
    expect(f.nodes.filter((n) => n.col === 1).map((n) => n.label)).toEqual(["Orphan", "Goat", OTHER_BENEFITS]);
    expect(f.nodes.find((n) => n.label === OTHER_BENEFITS)?.quiet).toBe(true);
  });
  it("says what Other benefits holds, with each count (DECISIONS 410)", () => {
    expect(f.other).toEqual([{ label: "Pump", value: 1, keys: [] }]);
  });
  it("keeps a column of steps in the order given, leaves out empty ones, and says how far along each is", () => {
    expect(f.nodes.filter((n) => n.col === 2).map((n) => [n.label, n.step])).toEqual([["Waiting", 0], ["Allocated", 1]]);
    expect(flow([row("a", "b", "Allocated")], cols(5)).nodes.filter((n) => n.col === 2).map((n) => n.label)).toEqual(["Allocated"]);
  });
});

describe("the river by value (DECISIONS 411)", () => {
  const f = flow([row("Recurring", "Orphan", "Waiting", { weight: 300 }), row("One payment", "Pump", "Waiting", { weight: 900 }), row("One payment", "Goat", "Allocated", { weight: 50 }), row("One payment", "Goat", "Waiting", { weight: 40 })], cols(2));
  it("sums the value in every column, so each column adds up to the total value", () => {
    expect(f.total).toBe(1290);
    for (const col of [0, 1, 2]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(1290);
  });
  it("names the benefits with the most value, not the most gifts, and folds the rest by value", () => {
    expect(f.nodes.filter((n) => n.col === 1).map((n) => [n.label, n.value])).toEqual([["Pump", 900], ["Orphan", 300], [OTHER_BENEFITS, 90]]);
    expect(f.other).toEqual([{ label: "Goat", value: 90, keys: [] }]);
  });
  it("leaves a gift with no value paid out of the bands", () => {
    expect(flow([row("a", "b", "Waiting", { weight: 0 })], cols(5)).links).toEqual([]);
  });
});

describe("opening the gifts behind the river (DECISIONS 412)", () => {
  const f = flow([row("Recurring", "Orphan", "Waiting", { key: "sub:1" }), row("One payment", "Orphan", "Allocated", { key: "a" }), row("One payment", "Pump", "Waiting", { key: "b" }), row("One payment", "Goat", "Waiting", { key: "c" })], cols(1));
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

describe("the river in five phases (DECISIONS 434)", () => {
  const five: FlowColumn[] = [{}, { keep: 5, other: OTHER_BENEFITS }, { keep: 2, other: OTHER_PARTNERS, quiet: ["Waiting for the partner", "Not assigned yet"] }, { steps: ["Not started", "In delivery", "Delivered"] }, { steps: ["Not reported yet", "Reported to the donor"] }];
  const r = (assigned: string, delivered: string, complete: string) => ({ at: ["One payment", "Pump", assigned, delivered, complete] });
  const f = flow([r("A", "In delivery", "Not reported yet"), r("A", "Delivered", "Reported to the donor"), r("B", "Delivered", "Reported to the donor"), r("C", "Delivered", "Not reported yet"), r("Not assigned yet", "Not started", "Not reported yet"), r("Waiting for the partner", "Not started", "Not reported yet")], five);
  it("names the largest partners, folds the rest, and puts the gifts with no partner yet last and quiet, never folded", () => {
    expect(f.nodes.filter((n) => n.col === 2).map((n) => [n.label, n.value, n.quiet ?? false])).toEqual([["A", 2, false], ["B", 1, false], [OTHER_PARTNERS, 1, true], ["Not assigned yet", 1, true], ["Waiting for the partner", 1, true]]);
  });
  it("counts every gift once in each of the five columns, and links only neighbours", () => {
    for (const col of [0, 1, 2, 3, 4]) expect(f.nodes.filter((n) => n.col === col).reduce((t, n) => t + n.value, 0)).toBe(6);
    expect(f.links.every((l) => f.nodes[l.to]!.col === f.nodes[l.from]!.col + 1)).toBe(true);
  });
  it("orders the last two columns as steps, least done first", () => {
    expect(f.nodes.filter((n) => n.col === 3).map((n) => n.label)).toEqual(["Not started", "In delivery", "Delivered"]);
    expect(f.nodes.find((n) => n.label === "Reported to the donor")?.step).toBe(1);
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

// Rule (DECISIONS 486): a gift's band stops at the column it has reached. Invented data.
describe("a gift that has not reached a column", () => {
  const cols: FlowColumn[] = [{}, { keep: 5, other: OTHER_BENEFITS }, { keep: 5, other: OTHER_PARTNERS }, { steps: ["In delivery", "Delivered"] }, { steps: ["Reported to the donor"] }];
  const f = flow([
    { at: ["One payment", "Sample Pump", "", "", ""] }, // no partner yet
    { at: ["One payment", "Sample Pump", "Sample Partner", "", ""] }, // accepted, not begun
    { at: ["Recurring", "Sample Sponsorship", "Sample Partner", "In delivery", ""] },
    { at: ["Recurring", "Sample Sponsorship", "Sample Partner", "Delivered", "Reported to the donor"] },
  ], cols);
  it("has no block for it there, and no band beyond where it stands", () => {
    expect(f.nodes.some((n) => n.label === "")).toBe(false);
    const count = (c: number): number => f.nodes.filter((n) => n.col === c).reduce((t, n) => t + n.value, 0);
    expect([0, 1, 2, 3, 4].map(count)).toEqual([4, 4, 3, 2, 1]); // each column holds only the gifts that got that far
    const into = (c: number): number => f.links.filter((l) => f.nodes[l.to]!.col === c).reduce((t, l) => t + l.value, 0);
    expect([1, 2, 3, 4].map(into)).toEqual([4, 3, 2, 1]);
  });
});

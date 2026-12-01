/**
 * orders-pick.test.ts
 *
 * What it does: examples of finding the gifts behind a month's bar or a benefit of the orders chart (DECISIONS 412).
 * Who calls it: npm test. Depends on: orders-pick.ts. Invented entries only.
 */

import { describe, expect, it } from "vitest";
import { OTHER_BENEFITS } from "./flow.js";
import type { OrderEntry } from "./orders.js";
import { ordersPicked } from "./orders-pick.js";

const e = (day: string, benefit: string, type: OrderEntry["type"], gift: number): OrderEntry => ({ day, benefit, type, index: 0, gift });
const entries = [e("2026-11-03", "Pump", "oneoff", 0), e("2026-11-09", "Orphan", "recurring", 1), e("2026-11-09", "Orphan", "ongoing", 1), e("2026-10-01", "Goat", "oneoff", 2), e("2020-01-01", "Pump", "oneoff", 3)];

describe("the gifts behind the orders chart", () => {
  it("opens one month's gifts for the switches that are on", () => {
    expect(ordersPicked(entries, "2026-11-20", ["recurring", "oneoff"], { month: "2026-11" })).toEqual([0, 1]);
  });
  it("counts a gift once even when it has several payments in the month", () => {
    expect(ordersPicked(entries, "2026-11-20", ["recurring", "ongoing"], { month: "2026-11" })).toEqual([1]);
  });
  it("opens one benefit over the twelve months, and leaves out older ones", () => {
    expect(ordersPicked(entries, "2026-11-20", ["oneoff"], { benefit: "Pump" })).toEqual([0]);
  });
  it("opens every benefit not named for Other benefits", () => {
    // One order each, so the two named are the first by name (Goat, Orphan) and Pump is folded.
    expect(ordersPicked(entries, "2026-11-20", ["recurring", "oneoff"], { benefit: OTHER_BENEFITS }, 12, 2)).toEqual([0]);
  });
});

/**
 * orders.test.ts
 *
 * What it does: examples of orders won against ongoing payments (DECISIONS 409), invented data.
 * Who calls it: npm test. Depends on: orders.ts.
 */

import { describe, expect, it } from "vitest";
import { orderEntries, orderHealth } from "./orders.js";

const pay = (day: string, over: Partial<{ carried: boolean; instalment: number | null; source: string }> = {}) => ({ day, benefit: "Sample benefit", source: "a", carried: false, instalment: null, ...over });
const types = (gifts: Parameters<typeof orderEntries>[0]) => orderEntries(gifts).map((e) => e.type);
const early = { recurring: false, oneOff: true, payments: [pay("2026-01-01")] }; // sets where the data begins

describe("orders won", () => {
  it("counts the first payment of a plan once, and the rest as ongoing", () => {
    expect(types([early, { recurring: true, oneOff: false, payments: [pay("2026-05-01"), pay("2026-04-01")] }])).toEqual(["oneoff", "recurring", "ongoing"]);
  });
  it("does not count a plan that was already running", () => {
    for (const payments of [[pay("2026-01-20")], [pay("2026-06-01", { carried: true })], [pay("2026-06-01", { instalment: 4 })]]) expect(types([early, { recurring: true, oneOff: false, payments }])).toEqual(["oneoff", "ongoing"]);
  });
  it("compares the last complete month with the three before it", () => {
    const days = ["2026-08-01", "2026-09-01", "2026-09-02", "2026-10-01", "2026-11-01", "2026-11-02", "2026-11-03", "2026-12-01"].map((day) => ({ day }));
    expect(orderHealth(days, "2026-12-15")).toEqual({ month: "2026-11", count: 3, average: 1, change: 200 });
  });
});

/**
 * plan-totals.test.ts
 *
 * What it does: examples of one total for a recurring gift whose payments came through several systems. Invented data only.
 * Who calls it: npm test. Depends on: plan-totals.ts.
 */

import { describe, expect, it } from "vitest";
import { planTotals, ranges } from "./plan-totals.js";

const pay = (paidDate: string, n: string, value = 35) => ({ paidDate, value, instalmentNumber: n });

describe("one total for a plan", () => {
  it("adds the old site's payments to the ones held, counting the month of the move once", () => {
    // 27 on the old site up to 02/01/26. Held here: January (also in the old site's count), then ten more.
    const held = [pay("2026-01-02", "1"), ...[2, 3, 4, 5, 6, 7, 8].map((m) => pay(`2026-0${m}-02`, String(m))), pay("2026-09-04", "27"), pay("2026-11-02", "28"), pay("2026-12-02", "29")];
    const t = planTotals(held, { match: "found", count: 27, first: "2023-11-02", last: "2026-01-02", total: 945 });
    expect(t).toMatchObject({ payments: 37, held: 11, earlier: 27, both: 1, since: "2023-11-02", crmLatest: 29 });
    expect(t.value).toBe(385 + 945 - 35);
  });
  it("is simply what is held when nothing earlier was found", () => {
    expect(planTotals([pay("2026-03-01", "1"), pay("2026-04-01", "2")], null)).toMatchObject({ payments: 2, value: 70, since: "2026-03-01", earlier: 0, both: 0 });
  });
  it("counts nothing from a history that could belong to another plan", () => {
    const t = planTotals([pay("2026-03-01", "5")], { match: "ambiguous", count: 9, first: "2025-01-01", last: "2025-09-01", total: 300 });
    expect(t).toMatchObject({ payments: 1, earlier: 0, ambiguous: true });
  });
  it("leaves a legacy upload out, and counts a payment that covers three months as three", () => {
    const t = planTotals([{ ...pay("2026-01-01", ""), legacyUpload: true }, { ...pay("2026-04-01", "2", 90), covers: 3 }], null);
    expect(t).toMatchObject({ payments: 3, held: 3, value: 90 });
  });
});

describe("a run of numbers said shortly", () => {
  it("joins runs and keeps single numbers", () => {
    expect(ranges([5, 6, 7, 8, 9, 28, 12, 13])).toBe("5 to 9, 12, 13, 28");
    expect(ranges([4])).toBe("4");
  });
});

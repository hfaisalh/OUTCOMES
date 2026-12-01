/**
 * month-bars.test.ts
 *
 * What it does: checks the one straight bar of a month: its blend of colours and its figures in words (DECISIONS 408).
 * Who calls it: npm test. Depends on: month-bars.ts.
 */

import { describe, expect, it } from "vitest";
import { blend, monthBars } from "./month-bars";

describe("one bar for a month", () => {
  it("runs from the bottom to the top with each colour's share, fading between them", () => {
    expect(blend([{ value: 1, colour: "red" }, { value: 1, colour: "blue" }])).toBe("linear-gradient(to top,red 0.0%,red 48.5%,blue 51.5%,blue 100.0%)");
    expect(blend([{ value: 0, colour: "red" }, { value: 2, colour: "blue" }])).toBe("linear-gradient(to top,blue 0.0%,blue 100.0%)");
  });
  it("says each month's figures in words and leaves an empty month empty", () => {
    const html = monthBars({ months: ["2026-01", "2026-02"], series: [{ label: "Sample benefit", values: [3, 0] }] });
    expect(html).toContain("Jan 26: 3. Sample benefit 3");
    expect(html).toContain("Feb 26: none");
    expect(html.match(/<i style=/g)).toHaveLength(1);
  });
});

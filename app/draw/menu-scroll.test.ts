/**
 * menu-scroll.test.ts
 *
 * What it does: tests where the phone's sideways menu row is put so the current page's entry shows (DECISIONS 542).
 * Who calls it: vitest. Depends on: app/draw/menu-scroll.ts.
 */
import { describe, expect, it } from "vitest";
import { menuScrollFor } from "./menu-scroll";

describe("the phone's menu row", () => {
  const row = { width: 390, scrollWidth: 1200, scrollLeft: 0 };
  it("does not move when the row has nothing to scroll", () => {
    expect(menuScrollFor({ width: 800, scrollWidth: 800, scrollLeft: 0 }, { left: 500, width: 100 })).toBe(0);
  });
  it("stays where it is when the entry is already in full view", () => {
    expect(menuScrollFor(row, { left: 100, width: 90 })).toBe(0);
    expect(menuScrollFor({ ...row, scrollLeft: 300 }, { left: 400, width: 90 })).toBe(300);
  });
  it("puts an entry that is out of view in the middle of the row", () => {
    expect(menuScrollFor(row, { left: 600, width: 110 })).toBe(460); // 600 - (390 - 110) / 2
  });
  it("brings in an entry that is cut off at the edge", () => {
    expect(menuScrollFor(row, { left: 350, width: 110 })).toBe(210);
  });
  it("never scrolls past either end", () => {
    expect(menuScrollFor(row, { left: 1150, width: 50 })).toBe(810); // the most the row can scroll
    expect(menuScrollFor({ ...row, scrollLeft: 500 }, { left: 10, width: 80 })).toBe(0);
  });
});

/**
 * salesforce-events.test.ts
 *
 * What it does: checks that a tick on the Salesforce files card leaves the person where they were: the donor list keeps its scroll place and the box keeps the keyboard.
 * Who calls it: npm test. Depends on: salesforce-events.ts, with the draw and the preview stubbed and a small stand-in page.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

// --- Stand-ins ---
const page = vi.hoisted(() => ({ list: { scrollTop: 0 }, focused: [] as unknown[] }));
vi.mock("../draw/draw", () => ({ draw: () => { page.list = { scrollTop: 0 }; } })); // a redraw makes a new, unscrolled list
vi.mock("../session/salesforce", () => ({ recompute: () => {}, choose: () => {}, loadSalesforce: () => {}, readSalesforce: () => {}, sfUi: { sameDonors: [] } }));
vi.mock("../session/live", () => ({ reloadLive: () => {} }));
vi.mock("../outcomes/outcome-change", () => ({ outcomeChange: () => {} }));
vi.mock("../state", () => ({ state: {} }));

import { again } from "./salesforce-events";

afterEach(() => vi.unstubAllGlobals());

describe("ticking a possible same donor", () => {
  it("keeps the list where it was scrolled to and the ticked box in focus", () => {
    page.list.scrollTop = 260;
    page.focused = [];
    vi.stubGlobal("document", {
      activeElement: { dataset: { sfDonor: "100200" } },
      querySelectorAll: () => [],
      querySelector: (s: string) => (s === ".sf-donors" ? page.list : s === '[data-sf-donor="100200"]' ? { focus: (o: unknown) => page.focused.push(o) } : null),
    });
    again();
    expect(page.list.scrollTop).toBe(260);
    expect(page.focused).toEqual([{ preventScroll: true }]);
  });
});

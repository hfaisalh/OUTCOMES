/**
 * window-tabs.test.ts
 *
 * What it does: tests the tabs of a pop-up window (DECISIONS 354): the accessible tabs markup, which tab is open (the first, unless one was chosen for this same subject), and the panels that are only hidden, never left out.
 * Who calls it: vitest. Depends on: window-tabs.ts. Invented names only.
 */
import { describe, expect, it } from "vitest";
import { winPanel, winTabOf, windowTabs } from "./window-tabs";

const TABS = [{ id: "details", label: "Details" }, { id: "history", label: "History", count: 7 }];

describe("windowTabs", () => {
  it("is a tablist of buttons with role tab, one selected, with the roving tab stop and a count", () => {
    const html = windowTabs("gift", "sub:1", TABS, "details");
    expect(html).toContain('role="tablist"');
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    expect(html).toContain('id="wt-gift-details" aria-selected="true" aria-controls="wp-gift-details" tabindex="0"');
    expect(html).toContain('id="wt-gift-history" aria-selected="false" aria-controls="wp-gift-history" tabindex="-1"');
    expect(html).toContain('data-wcount="gift:history">(7)');
    expect(html).toContain('data-wsubject="sub:1"');
  });
  it("escapes what it is given", () => {
    expect(windowTabs("g", '"><b>', [{ id: "a", label: "<i>" }], "a")).not.toContain("<i>");
  });
});

describe("winPanel", () => {
  it("is a tabpanel named by its tab, hidden unless it is the open one", () => {
    expect(winPanel("gift", "details", "details")).toBe('role="tabpanel" id="wp-gift-details" aria-labelledby="wt-gift-details"');
    expect(winPanel("gift", "history", "details")).toContain("hidden");
  });
});

describe("winTabOf", () => {
  it("is the first tab unless a tab was chosen for this same subject", () => {
    expect(winTabOf(undefined, "a", TABS)).toBe("details");
    expect(winTabOf({ subject: "a", tab: "history" }, "a", TABS)).toBe("history");
    expect(winTabOf({ subject: "b", tab: "history" }, "a", TABS)).toBe("details"); // another gift starts on its first tab
    expect(winTabOf({ subject: "a", tab: "gone" }, "a", TABS)).toBe("details");
    expect(winTabOf(undefined, "a", [])).toBe("");
  });
});

/**
 * today-strip.test.ts
 *
 * What it does: checks the row under the doors on the Home page: a tile for each thing to do, none for what is clear, and one line when all is clear.
 * Who calls it: npm test. Depends on: today-strip.ts. Invented steps only.
 */

import { describe, expect, it } from "vitest";
import { todayStripHtml } from "./today-strip";
import type { GuideStep } from "./setup-steps";

const step = (id: string, title: string, page: string, count: number): GuideStep =>
  ({ id, title, page, open: `Open ${page}`, done: count === 0, found: `${count} waiting`, why: "", todo: [], badge: count ? String(count) : "" });

describe("the Needs you now row", () => {
  it("shows a tile only for what has something to do, and it goes to the page", () => {
    const html = todayStripHtml([step("a", "Gifts to assign", "assignment", 4), step("b", "Work to review", "progress", 0)]);
    expect(html).toContain('data-page="assignment"');
    expect(html).toContain(">4<");
    expect(html).not.toContain("Work to review");
  });
  it("says so in one line when nothing needs a person", () => {
    const html = todayStripHtml([step("a", "Gifts to assign", "assignment", 0)]);
    expect(html).toContain("Nothing needs a person right now.");
    expect(html).not.toContain("data-page");
  });
});

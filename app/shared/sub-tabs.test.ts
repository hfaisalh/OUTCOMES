/**
 * sub-tabs.test.ts
 *
 * What it does: shows how a long form is split into sections (DECISIONS 369), with invented HTML.
 * Who calls it: vitest. Depends on: app/shared/sub-tabs.ts.
 */
import { describe, expect, it } from "vitest";
import { subTabs } from "./sub-tabs";

const form = 'intro<!--sub:a--><p>one</p><!--sub:b--><p>two</p>';

describe("subTabs", () => {
  it("keeps the intro, makes one tab and one panel for each marker, and shows only the first panel", () => {
    const html = subTabs("t", "x", form, { a: "First", b: "Second" });
    expect(html.startsWith("intro")).toBe(true);
    expect(html).toContain('data-wtab="t:a"');
    expect(html).toContain('data-wtab="t:b"');
    expect(html).toContain(">Second<");
    expect(html).toMatch(/id="wp-t-b"[^>]*hidden/);
    expect(html).not.toMatch(/id="wp-t-a"[^>]*hidden/);
  });
  it("draws every panel, so a field in a hidden section is still in the page and is saved", () => {
    expect(subTabs("t", "x", form, { a: "A", b: "B" })).toContain("<p>two</p>");
  });
  it("leaves a form without markers as it was", () => {
    expect(subTabs("t", "x", "<p>plain</p>", {})).toBe("<p>plain</p>");
  });
});

/**
 * org-chooser.test.ts
 *
 * What it does: checks who is asked where they want to work after sign-in, and what the window shows. Invented names only.
 * Who calls it: npm test. Depends on: org-chooser.ts.
 */

import { describe, expect, it } from "vitest";
import { orgChoiceHtml, shouldAsk } from "./org-chooser";

describe("the chooser after sign-in", () => {
  it("asks a person with several organisations, once", () => {
    expect(shouldAsk({ org: "a", orgs: ["a", "b"] }, false)).toBe(true);
    expect(shouldAsk({ org: "a", orgs: ["a", "b"] }, true)).toBe(false);
  });
  it("does not ask a person with one organisation, or a platform administrator", () => {
    expect(shouldAsk({ org: "a", orgs: ["a"] }, false)).toBe(false);
    expect(shouldAsk({ org: "a" }, false)).toBe(false);
    expect(shouldAsk({ platform: true, org: "a", orgs: ["a", "b"] }, false)).toBe(false);
  });
  it("lists each organisation by its name and marks the one the person is in", () => {
    const html = orgChoiceHtml(["a", "b"], { a: "Sample Trust", b: "Sample <Stage>" }, "a");
    expect(html).toContain("You belong to 2 organisations");
    expect(html).toContain("Sample Trust");
    expect(html).toContain("Sample &lt;Stage&gt;");
    expect(html).toMatch(/data-choose-org="a"[^>]*>.*You are here/);
    expect(html).toMatch(/data-choose-org="b"[^>]*>.*Switch to this one/);
  });
});

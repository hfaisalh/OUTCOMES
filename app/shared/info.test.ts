/**
 * info.test.ts
 *
 * What it does: checks the "i" button's HTML: it names what it explains, starts closed, and is left out when there is nothing to say.
 * Who calls it: npm test. Depends on: info.ts.
 */

import { describe, expect, it } from "vitest";
import { info } from "./info";

describe("the info button", () => {
  it("is a real button that says what it explains, with its note hidden until asked for", () => {
    const html = info("27 were paid on the old website.", "the payments");
    expect(html).toContain('aria-label="More about the payments"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toMatch(/class="info-p" role="note" hidden>27 were paid/);
  });
  it("is nothing at all when there is nothing to explain", () => {
    expect(info("  ")).toBe("");
  });
});

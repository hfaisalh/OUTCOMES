/**
 * org-code.test.ts
 *
 * What it does: tests the short code a new organisation is given from its name (DECISIONS 448). Invented names only.
 * Who calls it: vitest. Depends on: org-code.ts.
 */

import { describe, expect, it } from "vitest";
import { codeFromName, orgCode } from "./org-code";

describe("the short code of a new organisation", () => {
  it("is a few characters of the name, never the whole name", () => {
    expect(codeFromName("Sandbox")).toBe("sand");
    expect(codeFromName("Beta Relief")).toBe("bere");
    expect(codeFromName("Alpha Welfare Trust")).toBe("awt");
    expect(codeFromName("The Very Long Invented Name Of A Charity")).toBe("tvli");
  });
  it("uses only lower-case letters and numbers, whatever is typed", () => {
    expect(codeFromName("  Test world 1: Funding organisation ")).toBe("tw1f");
    expect(codeFromName("A")).toBe("aorg");
    expect(codeFromName("!!!")).toBe("org");
    for (const n of ["Sandbox", "Beta Relief", "A", "!!!", "Ünïcode Näme"]) expect(codeFromName(n)).toMatch(/^[a-z0-9]{2,30}$/);
  });
  it("is never used twice: a taken code gets the next free number", () => {
    expect(orgCode("Alpha Welfare Trust", [])).toBe("awt");
    expect(orgCode("Alpha Welfare Trust", ["awt"])).toBe("awt2");
    expect(orgCode("Another Worthy Thing", ["awt", "awt2", "_platform"])).toBe("awt3");
  });
});

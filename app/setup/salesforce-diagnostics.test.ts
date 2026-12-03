/**
 * salesforce-diagnostics.test.ts
 *
 * What it does: shows the lines an upload did not load, drawn as tabs by reason (DECISIONS 465). Invented lines only.
 * Who calls it: vitest. Depends on: salesforce-diagnostics.ts.
 */
import { describe, expect, it } from "vitest";
import type { HeldLine, SfResult } from "../../modules/28-salesforce-import/adapter";
import { diagnostics, diagnosticTabs } from "./salesforce-diagnostics";

const line = (reason: HeldLine["reason"], i: number): HeldLine => ({ reason, ref: `GTD-${i}`, date: "05/10/2026", donor: "Sample Person", benefit: "Small Pump", quantity: "1.00" });
const result = (held: HeldLine[]): SfResult => ({ held } as SfResult);
const held = [...[1, 2, 3, 4].map((i) => line("notPaid", i)), line("unknownBenefit", 5), line("badQuantity", 6), line("badQuantity", 7)];

describe("the tabs", () => {
  it("put a reason that needs a decision first, then the rest by how many lines they hold", () => {
    expect(diagnosticTabs(result(held))).toEqual(["unknownBenefit", "notPaid", "badQuantity"]);
  });
  it("show the first tab when none was chosen, with its count, its meaning and what to do", () => {
    const html = diagnostics(result(held), "");
    expect(html).toContain('aria-selected="true" tabindex="0" data-sf-tab="unknownBenefit">New benefit <span class="cnt">1</span>');
    expect(html).toContain("The answer is remembered.");
    expect(html).toContain("GTD-5");
    expect(html).not.toContain("GTD-1<"); // another tab's lines are not drawn
  });
  it("show the chosen tab's lines only", () => {
    const html = diagnostics(result(held), "notPaid");
    expect(html).toContain("GTD-4");
    expect(html).not.toContain("GTD-5");
  });
  it("draw nothing when every line was loaded", () => {
    expect(diagnostics(result([]), "")).toBe("");
  });
});

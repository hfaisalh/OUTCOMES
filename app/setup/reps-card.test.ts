/**
 * reps-card.test.ts
 *
 * What it does: tests the Reps card of the Organisation page (DECISIONS 504), with invented reps.
 * Who calls it: vitest. Depends on: reps-card.ts.
 */
import { describe, expect, it } from "vitest";
import type { View } from "../shared/pages";
import { repsCard } from "./reps-card";

const view = (over: Partial<View> = {}): View => ({ live: true, workOrders: [], reps: [], ...over }) as unknown as View;
const amina = { id: "C-101", name: "Amina Sample", standing: "trusted" as const, firstSeen: "2026-12-04" };

describe("the Reps card", () => {
  it("says so plainly when there are no reps yet", () => {
    const html = repsCard(view());
    expect(html).toContain("No reps yet");
    expect(html).toContain("0 reps");
  });
  it("lists a rep with their contact ID and gifts, Trusted chosen and Caution switched off", () => {
    const html = repsCard(view({ reps: [amina], workOrders: [{ repId: "C-101" }, { repId: "C-101" }, {}] as unknown as View["workOrders"] }));
    expect(html).toContain("<b>Amina Sample</b>");
    expect(html).toContain("<code>C-101</code>");
    expect(html).toContain('<td class="n">2</td>');
    expect(html).toContain('value="trusted" checked>');
    expect(html).toContain('value="caution" disabled>');
    expect(html).toContain("Caution cannot be chosen until its rules are agreed");
  });
  it("is not shown in the demo, where nothing is saved", () => {
    expect(repsCard(view({ live: false }))).toBe("");
  });
});

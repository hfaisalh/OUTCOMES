/**
 * workflow-flowchart.test.ts
 *
 * What it does: tests the flow chart of a workflow (DECISIONS 136, 347): ten steps in order, stages as rectangles and processes as diamonds, the rules above and the needs below on their own dotted lines, the ticks, crosses and repeat, and that a step a workflow does not use is drawn dashed. Invented data. These tests double as examples.
 * Who calls it: vitest. Depends on: workflow-flowchart.ts and flow-steps.ts.
 */

import { describe, expect, it } from "vitest";
import type { FrameworkTemplate } from "../../modules/02-project-rules/categories";
import { flowChart, layoutFor } from "./workflow-flowchart";

const fw = (over: Partial<FrameworkTemplate> = {}): FrameworkTemplate => ({ id: "w", name: "Orphan sponsorship", unit: "orphan", cycle: "quarterly", reportType: "Quarterly orphan update", instalment: "per_period", unitsPerBeneficiary: 3, assign: "auto", confirmDays: 3, approve: true, feedback: true, ...over }) as FrameworkTemplate;
const text = (svg: string): string => svg.replace(/<title>.*?<\/title>/g, "").replace(/<[^>]*>/g, " ");
const titles = ["Gift", "Work order", "Assignment", "Confirmation", "Allocation", "Delivery", "Review", "Report", "Complete", "Feedback"];
const stageTitles = (svg: string): string[] => [...svg.matchAll(/<text [^>]*class="fc-t">([^<]*)<\/text>/g)].map((m) => m[1] as string);

describe("the flow chart", () => {
  it("carries ten steps in order, each box with only its title", () => {
    expect(stageTitles(flowChart(fw(), undefined, 1))).toEqual(titles);
  });
  it("is the same chart whatever the workflow's decisions are, since they are set in the panel", () => {
    expect(stageTitles(flowChart(fw({ instalment: "share_of_whole", unitsPerBeneficiary: 1, assign: "auto", confirmDays: 9, approve: false }), undefined, 1))).toEqual(titles);
  });
  it("draws a rectangle for a stage and a diamond for a process, with the reject branches going back", () => {
    const svg = flowChart(fw(), undefined, 1);
    expect((svg.match(/ L[^"]*Z"/g) ?? []).length).toBe(3); // assignment, confirmation and review
    expect(svg).toContain("Reject: reassign");
    expect(svg).toContain("Reject: to partner");
    expect((svg.match(/<title>Rejected<\/title>/g) ?? []).length).toBe(2); // a red circled cross on each rejected return
    expect(svg).toContain("<title>Accepted</title>"); // the partner accepts the batch
    expect(svg).toContain("<title>Approved</title>"); // MWF approves the work
  });
  it("hangs the rules above in blue and the needs below in amber, each on its own dotted line", () => {
    const svg = flowChart(fw(), undefined, 1);
    expect(svg).toContain('class="fc-l rl"');
    expect(svg).toContain('class="fc-l nd"');
    expect((svg.match(/class="fc-lr"/g) ?? []).length).toBe(10);
    expect((svg.match(/class="fc-ln"/g) ?? []).length).toBe(10);
    expect(text(svg)).toContain("converted into units");
    expect(text(svg)).toContain("A partner that");
  });
  it("hides a layer when asked, with its dotted lines", () => {
    const noRules = flowChart(fw(), undefined, 1, { rules: false, needs: true });
    expect(noRules).not.toContain("fc-lr");
    expect(noRules).toContain("fc-ln");
    const none = flowChart(fw(), undefined, 1, { rules: false, needs: false });
    expect(none).not.toContain("fc-l ");
  });
  it("makes each step open its panel, and marks the open one, Gift having none", () => {
    const svg = flowChart(fw(), undefined, 4);
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(svg).toContain(`data-wf-stage="${n}"`);
    expect((svg.match(/data-wf-stage="4"/g) ?? []).length).toBe(2); // Allocation and Delivery share a panel
    expect((svg.match(/class="fc-node on/g) ?? []).length).toBe(2);
    expect(svg).toContain('class="fc-fixed"'); // Gift opens nothing
  });
  it("draws a step the workflow does not use, and one not built yet, dashed", () => {
    const svg = flowChart(fw({ approve: false, feedback: false }), undefined, 1);
    expect(svg).toContain("Review: this workflow does not use this step");
    expect(svg).toContain("Feedback: this workflow does not use this step");
    const all = flowChart(fw(), undefined, 1);
    expect(all).toContain("Feedback: not built yet"); // Feedback is not built even when the workflow asks for it
    expect(all).not.toContain("Review: this workflow");
  });
});

describe("the repeat (decision 317)", () => {
  it("draws the repeat back to Report and the way out to Feedback for a living workflow, and not for a transactional one", () => {
    const living = flowChart(fw({ instalment: "per_period", cycle: "monthly" }), undefined, 6);
    expect(text(living)).toContain("Repeats");
    expect(text(living)).toContain("Repeat ends");
    expect(living).toContain('data-wf-stage="8"');
    const once = flowChart(fw({ instalment: "share_of_whole", cycle: "on_delivery" }), undefined, 6);
    expect(text(once)).not.toContain("Repeat ends");
    expect(once).not.toContain('data-wf-stage="8"');
    expect(text(flowChart(fw({ instalment: "per_period", cycle: "on_delivery" }), undefined, 6))).not.toContain("Repeat ends");
  });
});

describe("the chart's width (decision 349)", () => {
  const natural = layoutFor(0).total;
  it("is drawn in real pixels, so a wider card gives wider gaps and a little wider boxes, never bigger words", () => {
    const base = layoutFor(natural), wide = layoutFor(1700);
    expect(wide.total).toBe(1700);
    expect(wide.W).toBeGreaterThan(base.W);
    expect(wide.W).toBeLessThanOrEqual(104);
    const gapBase = base.x[1]! - base.x[0]! - base.W, gapWide = wide.x[1]! - wide.x[0]! - wide.W;
    expect(gapWide).toBeGreaterThan(gapBase);
    expect(flowChart(fw(), undefined, 1, undefined, 1700)).toContain('viewBox="0 0 1700 ');
  });
  it("keeps the two tick gaps wider than the others, and every step inside the chart, at any width", () => {
    for (const w of [600, natural, 1300, 1800, 2600]) {
      const { x, W, total } = layoutFor(w);
      expect(total).toBe(Math.max(w, natural)); // never squeezed below its natural width
      expect(x[0]!).toBeGreaterThanOrEqual(0);
      expect(x[9]! + W).toBeLessThanOrEqual(total + 0.001);
      const gap = (i: number): number => x[i + 1]! - x[i]! - W;
      expect(gap(3)).toBeGreaterThan(gap(0)); // after Confirmation
      expect(gap(6)).toBeGreaterThan(gap(0)); // after Review
      for (let i = 1; i < x.length; i++) expect(x[i]!).toBeGreaterThan(x[i - 1]!);
    }
  });
  it("uses its natural width until the page has measured", () => {
    expect(flowChart(fw(), undefined, 1)).toContain(`viewBox="0 0 ${natural} `);
  });
  it("keeps a tick close to its step at any width, with an arrow only after the tick", () => {
    const { x, W } = layoutFor(2600);
    const gate = x[4]! - x[3]! - W;
    expect(gate).toBeLessThanOrEqual(84);
    expect(gate).toBeGreaterThan(x[1]! - x[0]! - W);
    const svg = flowChart(fw(), undefined, 1, undefined, 1700);
    const spine = [...svg.matchAll(/<path d="M[\d.]+ 202 H[\d.]+" class="fc-edge"( marker-end="url\(#fc-arrow\)")?\/>/g)];
    expect(spine.length).toBe(11); // nine steps joined, and each tick gap has two pieces
    expect(spine.filter((m) => m[1] === undefined).length).toBe(2); // the piece into each tick has no arrow
  });
});

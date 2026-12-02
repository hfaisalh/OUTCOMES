/**
 * rules-page.test.ts
 *
 * What it does: tests the Rules page (DECISIONS 283, 325): every group of rules is there with its source, and the settings beside them use the data attributes the one change handler already understands. Invented workflows.
 * Who calls it: vitest. Depends on: rules-page.ts.
 */
import { describe, expect, it } from "vitest";
import { rulesPage, rulesUi } from "./rules-page";
import type { View } from "../shared/pages";

rulesUi.section = "all"; // every group on one page, as these tests read them all (DECISIONS 424)

const v = (over: Record<string, unknown> = {}) => ({ graceDays: 30, requireRef: true, frameworks: [{ id: "wf-orphan", name: "Orphan <care>", assign: "auto", confirmDays: 5, urgent: false, unit: "child", cycle: "monthly", reportType: "x", unitsPerBeneficiary: 3 }], giftProjects: [{ id: "g1", name: "Aghosh", enrolAuto: true }, { id: "g2", name: "Water" }], projects: [{ id: "p1", name: "Alpha Trust", batchSize: 25 }], ...over }) as unknown as View;

describe("the Rules page", () => {
  const html = rulesPage(v());
  it("lists every group of rules in order, each rule with its source", () => {
    for (const t of ["Assigning a gift to a partner", "Confirmation by the partner", "Allocating a gift", "The waiting list and enrolment", "A sponsor who stops paying", "Renewals, and a beneficiary who ends"]) expect(html).toContain(t);
    expect(html.indexOf("Assigning")).toBeLessThan(html.indexOf("Allocating"));
    expect(html).toContain('<span class="ru-src">DECISIONS 183</span>');
    expect(html).toContain("beneficiaries marked priority");
  });
  it("carries the live numbers in the rules", () => {
    expect(html).toContain("More than 30 days behind");
    expect(html).toContain("switched on");
  });
  it("puts the settings beside the rules, with the attributes the one change handler already understands", () => {
    expect(html).toContain('data-wf-assign="wf-orphan"');
    expect(html).toContain('<option value="auto" selected>Automatically</option>');
    expect(html).toContain('data-wf-flag="urgent" data-wf="wf-orphan"');
    expect(html).toContain('data-wf-confirm="days" data-wf="wf-orphan" value="5"');
    expect(html).toMatch(/checked[^>]*data-require-ref="1"/);
    expect(html).toContain('data-grace="1" value="30"');
  });
  it("escapes names, shows enrol automatically by project and a partner's own batch size", () => {
    expect(html).toContain("Orphan &lt;care&gt;");
    expect(html).toContain('<span>Aghosh</span><span class="pill ready">On</span>');
    expect(html).toContain('<span>Water</span><span class="pill ">Off</span>');
    expect(html).toContain("Alpha Trust 25");
  });
  it("is calm with no workflow and no project", () => {
    const empty = rulesPage(v({ frameworks: [], giftProjects: [] }));
    expect(empty).toContain("No workflow yet.");
    expect(empty).toContain("No project yet.");
  });
});

describe("the Rules page: delivery, reporting, timing and what is not automatic (decision 325)", () => {
  const html = rulesPage(v());
  it("is called Rules, and opens with an at-a-glance strip that links to its groups", () => {
    expect(html).toContain("<h1>Rules</h1>");
    expect(html).toContain('class="metrics ru-glance"');
    expect(html).toContain('data-ru-section="delivery"'); // a tile opens its group (DECISIONS 424)
  });
  it("numbers the groups in the order a gift travels, with a list of them beside", () => {
    expect(html).toContain('<nav class="ru-nav" aria-label="Groups of rules">');
    for (const t of ["Delivery, review and fulfilment", "Reporting that repeats", "How the clock runs"]) expect(html).toContain(t);
    expect(html.indexOf("A sponsor who stops paying")).toBeLessThan(html.indexOf("Delivery, review and fulfilment"));
  });
  it("puts the delivery and reporting controls beside their rules, with the attributes the one change handler understands", () => {
    expect(html).toContain('data-wf-fulfilled="wf-orphan"');
    expect(html).toContain('data-wf-flag="approve" data-wf="wf-orphan"');
    expect(html).toContain('data-wf-flag="feedback" data-wf="wf-orphan"');
    expect(html).toContain('data-wf-full="wf-orphan"');
    expect(html).toContain('data-wf-loop="wf-orphan"');
  });
  it("lists what is not automatic yet, so nobody expects it", () => {
    expect(html).toContain('id="ru-notyet"');
    expect(html).toContain("Messages to donors");
  });
});

describe("the automatic work on the Rules page (decision 326)", () => {
  const html = rulesPage(v({ autoRules: { allocate: true, remindBefore: 2 }, autoLast: { at: "2026-12-01T03:00:00Z", by: "Automation", text: "Reminders and moves: 2 reminders left, 1 gift moved." } }));
  it("has the group, with every value a setting rather than fixed", () => {
    expect(html).toContain("Reminders, moving gifts and the daily run");
    for (const k of ["daily", "remind", "assign", "allocate", "remindLate", "remindBefore"]) expect(html).toContain(`data-auto-rule="${k}"`);
    expect(html).toMatch(/checked[^>]*data-auto-rule="allocate"/); // the saved setting is shown
    expect(html).toContain('data-auto-rule="remindBefore" value="2"');
    expect(html).toContain('data-wf-moveafter="wf-orphan"');
    expect(html).toContain('placeholder="Never"');
  });
  it("can be run by hand and says what the last run did", () => {
    expect(html).toContain('data-auto="run">Run now');
    expect(html).toContain("Last run 01/12/26 by Automation: Reminders and moves: 2 reminders left, 1 gift moved.");
  });
});

describe("one group at a time (DECISIONS 424)", () => {
  it("shows only the chosen group, and the first by default", () => {
    rulesUi.section = "";
    const first = rulesPage({ workOrders: [], frameworks: [] } as never);
    expect((first.match(/class="card ru-card/g) ?? []).length).toBe(1);
    expect(first).toContain('aria-current="true"');
    rulesUi.section = "notyet";
    expect(rulesPage({ workOrders: [], frameworks: [] } as never)).toContain("Not automatic yet</h2>");
    rulesUi.section = "all";
  });
});

/**
 * reports-tab.test.ts
 *
 * What it does: tests the Distributions tab and the Reports tab of a project's window (DECISIONS 532), with invented places.
 * Who calls it: vitest. Depends on: distributions-tab.ts, reports-tab.ts, project-form.ts and the modules they draw from.
 */

import { describe, expect, it } from "vitest";
import { applyDistributionAction, emptyDistributions, type Distributions } from "../../modules/40-distributions/distributions";
import type { ReportInput } from "../../modules/41-project-reports/report";
import { emptyDiary } from "../../modules/38-diary/diary";
import { diaryTabHtml } from "./diary-tab";
import { distributionsTabHtml } from "./distributions-tab";
import { projectFormHtml } from "./project-form";
import { reportsTabHtml, type ReportsTabData } from "./reports-tab";

const P = new Set(["winter"]);
const add = (d: Distributions, b: Record<string, unknown>): Distributions => { const r = applyDistributionAction(d, { action: "dst-add", projectId: "winter", ...b }, "Sample Officer", "2027-02-20T09:00:00.000Z", P); if (!r || "error" in r) throw new Error("refused"); return r.value; };
const saved = (): Distributions => add(add(emptyDistributions(), { date: "2027-01-20", place: "Sample <Town>", lead: "Sample Lead", reached: 120, reachedKind: "households", counts: [{ what: "Winter packs", number: 120 }] }), { date: "2027-02-04", place: "Sample Village", reached: 300, counts: [{ what: "Meals", number: 1300 }], link: "https://drive.example.org/f/2" });
const input: ReportInput = { orgName: "Sample Relief", project: { name: "Winter appeal", start: "2027-01-01", plannedEnd: "2027-02-10" }, paidBy: "Source", today: "2027-02-20", work: [], events: saved().events, entries: [{ id: "U1", projectId: "winter", date: "2027-02-02", text: "کام مکمل <b>", by: "Sample Officer", at: "2027-02-02T10:00:00.000Z" }], orders: [] };
const data = (over: Partial<ReportsTabData> = {}): ReportsTabData => ({ input, kind: "period", month: "2027-02", canSeeCosts: true, currency: "PKR", error: "", note: "", ...over });

describe("the Distributions tab of a project", () => {
  const html = distributionsTabHtml("winter", saved(), "2027-02-20");
  it("adds the events up in tiles: events, places, who was reached, and each thing given", () => {
    expect(html).toContain("<b>2</b><span>distributions</span>");
    expect(html).toContain("<b>300</b><span>people reached</span>");
    expect(html).toContain("<b>120</b><span>households reached</span>");
    expect(html).toContain("<b>1,300</b><span>Meals</span>");
  });
  it("lists one line an event, newest first, as text, with the evidence link opening in a new tab", () => {
    expect(html.indexOf("04/02/27")).toBeLessThan(html.indexOf("20/01/27"));
    expect(html).toContain("Sample &lt;Town&gt;");
    expect(html).toContain('href="https://drive.example.org/f/2" target="_blank" rel="noopener noreferrer"');
  });
  it("asks for counts only, and never a date in the future", () => {
    expect(html).toContain("Do not name anyone here");
    expect(html).toContain('id="dst-date" value="2027-02-20" max="2027-02-20"');
    expect(distributionsTabHtml("winter", emptyDistributions(), "2027-02-20")).toContain("No distributions yet");
  });
});

describe("the Reports tab of a project", () => {
  it("shows the period report of the month chosen, updates as typed text", () => {
    const html = reportsTabHtml(data());
    expect(html).toContain("Winter appeal: progress report, February 2027");
    expect(html).toContain('id="rp-month" value="2027-02" max="2027-02"');
    expect(html).toContain("کام مکمل &lt;b&gt;");
    expect(html).not.toContain('id="rp-actual"'); // the actual cost belongs to the completion report
  });
  it("shows the completion report with the actual cost box, unless the role does not show costs", () => {
    const html = reportsTabHtml(data({ kind: "completion", completion: { actual: 500, currency: "PKR", note: "Ledger", by: "Sample Finance", at: "2027-02-19T09:00:00.000Z" } }));
    expect(html).toContain("Winter appeal: completion report");
    expect(html).toContain('id="rp-actual" type="number" inputmode="decimal" min="0" step="0.01" value="500"');
    expect(reportsTabHtml(data({ kind: "completion", canSeeCosts: false }))).not.toContain('id="rp-actual"');
  });
  it("has the evidence checklist above the report: a word for each state, and a press moves it on", () => {
    const html = reportsTabHtml(data({ projectId: "winter", evidence: { winter: { photos: { state: "in", by: "Sample Officer", at: "2027-02-01T09:00:00.000Z" } } } }));
    expect(html).toContain("1 of 7 in, 6 owed");
    expect(html).toContain('data-evd="photos" data-next="na"');
    expect(html).toContain('data-evd="bills" data-next="in"');
    expect(html).toContain('<span class="pill review">Owed</span>');
    expect(reportsTabHtml(data())).not.toContain("data-evd");
  });
  it("falls back to this month when the month is not one", () => {
    expect(reportsTabHtml(data({ month: "soon" }))).toContain("February 2027");
  });
});

describe("attaching a file (DECISIONS 533)", () => {
  it("is offered on a distribution and on an update only when the document store is on", () => {
    expect(distributionsTabHtml("winter", saved(), "2027-02-20")).not.toContain("data-pjf");
    const on = distributionsTabHtml("winter", saved(), "2027-02-20", "", true);
    expect(on).toContain('data-pjf="attach" data-into="dst-link"');
    expect(on).toContain("Evidence folder");
    expect(diaryTabHtml({ name: "Winter appeal" }, "winter", emptyDiary(), "2027-02-20", "", true)).toContain('data-pjf="attach" data-into="dy-link"');
    expect(diaryTabHtml({ name: "Winter appeal" }, "winter", emptyDiary(), "2027-02-20")).not.toContain("data-pjf");
  });
});

describe("the tabs of the project window", () => {
  const ctx = { crmNames: [], partners: [], diary: null, today: "2027-02-20" };
  it("offer Distributions and Reports to a signed-in organisation only", () => {
    const demo = projectFormHtml({ name: "Winter appeal" }, "winter", ctx);
    expect(demo).not.toContain('data-tab="distributions"');
    expect(demo).not.toContain('data-tab="reports"');
    const live = projectFormHtml({ name: "Winter appeal" }, "winter", { ...ctx, distributions: saved(), reports: data(), paidBy: "Source" });
    expect(live).toContain('data-tab="distributions">Distributions <span class="muted">(2)</span>');
    expect(live).toContain('data-tab="reports">Reports');
    expect(live).toContain("Paid by: Source");
  });
});

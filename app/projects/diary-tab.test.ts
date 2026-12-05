/**
 * diary-tab.test.ts
 *
 * What it does: tests the Diary tab of a project, the Waiting for card and the project form's dates (DECISIONS 530), with invented projects.
 * Who calls it: vitest. Depends on: diary-tab.ts, waiting-card.ts, project-form.ts, modules/38-diary.
 */

import { describe, expect, it } from "vitest";
import { applyDiaryAction, emptyDiary, type Diary } from "../../modules/38-diary/diary";
import { diaryTabHtml } from "./diary-tab";
import { projectFormHtml } from "./project-form";
import { waitingCard } from "./waiting-card";

const P = new Set(["pumps"]);
const add = (d: Diary, body: Record<string, unknown>): Diary => { const r = applyDiaryAction(d, { action: "dry-add", projectId: "pumps", ...body }, "Sample Officer", "2027-01-20T09:00:00.000Z", P); if (!r || "error" in r) throw new Error("not added"); return r.value; };
const diary = (): Diary => add(add(emptyDiary(), { date: "2027-01-10", text: "<b>Digging</b> started", link: "https://drive.example.org/f/1" }), { date: "2027-01-15", text: "کام رک گیا", waitingFor: "Accounts" });
const project = { name: "Sample Pumps", start: "2027-01-01", plannedEnd: "2027-01-18", place: "Sample District", lead: "Sample Lead" };

describe("the Diary tab of a project", () => {
  const html = diaryTabHtml(project, "pumps", diary(), "2027-01-20");
  it("says how the project stands, in the team's words, with its dates, place and lead", () => {
    expect(html).toContain("Running late");
    expect(html).toContain("01/01/27");
    expect(html).toContain("Sample District");
    expect(html).toContain("Sample Lead");
  });
  it("lists updates newest first, as typed and as text, with the link opening in a new tab", () => {
    expect(html.indexOf("15/01/27")).toBeLessThan(html.indexOf("10/01/27"));
    expect(html).toContain("&lt;b&gt;Digging&lt;/b&gt; started"); // typed text never becomes HTML
    expect(html).toContain('dir="auto"'); // Urdu reads right to left
    expect(html).toContain('href="https://drive.example.org/f/1" target="_blank" rel="noopener noreferrer"');
  });
  it("makes an open wait loud, with who is waited for, the days, and a way to end it", () => {
    expect(html).toContain("Waiting for Accounts · 5 days");
    expect(html).toContain('data-dry="done"');
    expect(html).toContain("1 waiting");
  });
  it("invites the first update when there are none, and asks for dates when the project has none", () => {
    const empty = diaryTabHtml({ name: "New" }, "pumps", emptyDiary(), "2027-01-20");
    expect(empty).toContain("No updates yet");
    expect(empty).toContain("has no dates yet");
  });
  it("shows a refusal beside the Add button", () => {
    expect(diaryTabHtml(project, "pumps", emptyDiary(), "2027-01-20", "Say what happened, in a few words.")).toContain('role="alert">Say what happened');
  });
});

describe("the Waiting for card", () => {
  it("lists every open wait with its project, who and the days, and opens the project on its Diary", () => {
    const html = waitingCard(diary(), () => "Sample Pumps", "2027-01-20");
    expect(html).toContain("Waiting for");
    expect(html).toContain("<b>Accounts</b>: 1");
    expect(html).toContain('data-pj="open" data-tab="diary" data-id="pumps"');
    expect(html).toContain('<td class="num">5</td>');
  });
  it("is not drawn when nothing is waited for", () => {
    expect(waitingCard(emptyDiary(), () => "", "2027-01-20")).toBe("");
    expect(waitingCard(null, () => "", "2027-01-20")).toBe("");
  });
});

describe("the project form", () => {
  const ctx = { crmNames: [], partners: [] };
  it("has the dates, place and lead, and a Diary tab only where the diary is there (not in the demo)", () => {
    const html = projectFormHtml(project, "pumps", { ...ctx, diary: diary(), today: "2027-01-20" });
    for (const id of ["pr-start", "pr-planned", "pr-actual", "pr-place", "pr-lead"]) expect(html).toContain(`id="${id}"`);
    expect(html).toContain('data-tab="diary">Diary <span class="muted">(2)</span>');
    expect(projectFormHtml(project, "pumps", ctx)).not.toContain('data-tab="diary"');
    expect(projectFormHtml({}, "", { ...ctx, diary: diary() })).not.toContain('data-tab="diary"'); // a new project has no diary yet
  });
  it("draws the Diary in place of the details when that tab is chosen", () => {
    const html = projectFormHtml(project, "pumps", { ...ctx, diary: diary(), today: "2027-01-20" }, "", "diary");
    expect(html).toContain('data-dry="add"');
    expect(html).not.toContain('id="pr-name"');
  });
});

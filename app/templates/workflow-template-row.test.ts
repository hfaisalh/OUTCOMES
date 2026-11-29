/**
 * workflow-template-row.test.ts
 *
 * What it does: tests the Template row on a workflow's Report and Feedback panels (DECISIONS 351): the default shown first, a chosen template marked, only the right kind listed, a clear message when the feature is off, when there are no templates yet and when the workflow does not use the slot.
 * Who calls it: vitest. Depends on: workflow-template-row.ts, the matching rules and the starter workflows. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { addStarterWorkflows } from "../../modules/02-project-rules/workflows";
import { starterOutcomeTypes } from "../../modules/05-outcomes/outcome-types";
import { applyTemplateAction, emptyTemplates, type Templates } from "../../modules/22-templates/templates";
import type { View } from "../shared/pages";
import { templateRowHtml } from "./workflow-template-row";

const added = addStarterWorkflows([], starterOutcomeTypes());
const WF = Object.fromEntries(added.frameworks.map((f) => [f.id, f]));
const full = (applyTemplateAction(emptyTemplates(), { action: "tpl-starters" }, "Sam", "2026-11-29T10:00:00.000Z") as { value: Templates }).value;
const view = (templates: Templates, over: Partial<View> = {}): View => ({ templates, features: { templates: true }, outcomeTypes: added.types, frameworks: added.frameworks, ...over }) as View;

describe("the Template row of a workflow", () => {
  it("shows the default first, the templates made for that slot, and where it is used", () => {
    const html = templateRowHtml(WF["orphan-sponsorship"]!, "report", view(full));
    expect(html).toContain("Report template");
    expect(html).toContain('<option value="" selected>Default: Sponsorship progress report</option>');
    expect(html).toContain("Delivered once report</option>");
    expect(html).not.toContain("Feedback request</option>"); // another kind
    expect(html).toContain('data-wf-template="orphan-sponsorship|report"');
    expect(html).toContain("Using the default: Sponsorship progress report, version 1.");
    expect(html).toContain('data-tpl-goto="TPL-0001"');
  });

  it("marks a template the workflow chose, and says it is the choice", () => {
    const pick = full.records.find((t) => t.starter === "milestone-report")!;
    const html = templateRowHtml({ ...WF["orphan-sponsorship"]!, reportTemplate: pick.id }, "report", view(full));
    expect(html).toContain(`<option value="${pick.id}" selected>Milestone report</option>`);
    expect(html).toContain("Using your choice: Milestone report");
    expect(html).not.toContain('<option value="" selected>');
  });

  it("falls back to the default when the chosen template is gone", () => {
    const html = templateRowHtml({ ...WF["orphan-sponsorship"]!, reportTemplate: "TPL-0099" }, "report", view(full));
    expect(html).toContain('<option value="" selected>Default: Sponsorship progress report</option>');
  });

  it("lists only reminders for the payment reminder, and says a gift paid once has none", () => {
    const rem = templateRowHtml(WF["orphan-sponsorship"]!, "reminder", view(full));
    expect(rem).toContain("Missed payment reminder</option>");
    expect(rem).toContain("Renewal invitation</option>");
    expect(rem).not.toContain("Sponsorship progress report</option>");
    expect(templateRowHtml(WF["water-pump"]!, "reminder", view(full))).toContain("paid once cannot fall behind");
  });

  it("says plainly when feedback is switched off for the workflow", () => {
    expect(templateRowHtml({ ...WF["water-pump"]!, feedback: false }, "feedback", view(full))).toContain("does not ask for feedback");
  });

  it("says plainly when the feature is off and when there are no templates yet", () => {
    expect(templateRowHtml(WF["orphan-sponsorship"]!, "report", view(full, { features: { templates: false } }))).toContain("switched off");
    expect(templateRowHtml(WF["orphan-sponsorship"]!, "report", view(full, { features: { templates: false } }))).not.toContain("<select");
    const none = templateRowHtml(WF["orphan-sponsorship"]!, "report", view(emptyTemplates()));
    expect(none).toContain("No templates yet");
    expect(none).toContain("Sponsorship progress report");
    expect(none).toContain('data-tpl-goto=""');
  });

  it("says when the default template was removed, and how to get it back", () => {
    const gone = { records: full.records.filter((t) => t.starter !== "sponsorship-report"), counter: full.counter };
    const html = templateRowHtml(WF["orphan-sponsorship"]!, "report", view(gone));
    expect(html).toContain("is not in your templates");
    expect(html).toContain("Load the full set");
  });

  it("escapes a name, so a template can never add markup to the page", () => {
    const bad = { records: [{ ...full.records[0]!, name: '<img src=x onerror="a()">' }], counter: 1 };
    const html = templateRowHtml(WF["orphan-sponsorship"]!, "report", view(bad));
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});

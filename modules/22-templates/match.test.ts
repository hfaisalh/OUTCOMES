/**
 * match.test.ts
 *
 * What it does: tests how a workflow finds its templates (DECISIONS 351): the default picked from what the workflow is, the workflow's own choice, the fall-back when a template was removed, the slots a workflow does not use, where each template is used, and the one change a person makes.
 * Who calls it: vitest. Depends on: defaults.ts, resolve.ts, choice.ts, the starter workflows and the library. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { isFrameworkTemplate } from "../02-project-rules/categories";
import { addStarterWorkflows } from "../02-project-rules/workflows";
import { starterOutcomeTypes } from "../05-outcomes/outcome-types";
import { setTemplateChoice } from "./choice";
import { defaultTemplatesFor } from "./defaults";
import { resolveTemplates, usedBy } from "./resolve";
import { applyTemplateAction, emptyTemplates, type Templates } from "./templates";

const added = addStarterWorkflows([], starterOutcomeTypes());
const WF = Object.fromEntries(added.frameworks.map((f) => [f.id, f]));
const run = (s: Templates, b: Record<string, unknown>) => applyTemplateAction(s, b, "Sample Admin", "2026-11-29T10:00:00.000Z") as { value: Templates; error?: string };
const full = run(emptyTemplates(), { action: "tpl-starters" }).value;
const names = (id: string, lib = full) => Object.values(resolveTemplates(WF[id]!, lib.records)).map((p) => p.template?.name ?? "none");

describe("the default for each starting workflow", () => {
  it.each([
    ["orphan-sponsorship", "sponsorship-report", "missed-payment", "feedback-request"],
    ["student-sponsorship", "sponsorship-report", "missed-payment", "feedback-request"],
    ["water-pump", "delivered-report", null, "feedback-request"],
    ["house-build", "delivered-report", null, "feedback-request"],
    ["livelihood-start", "milestone-report", null, "feedback-request"],
    ["activity", "activity-report", null, "feedback-request"],
  ])("%s gets %s, %s and %s", (id, report, reminder, feedback) => {
    expect(defaultTemplatesFor(WF[id]!)).toEqual({ report, reminder, feedback });
  });

  it("is told by what the workflow is, so a workflow of the organisation's own gets a sensible one too", () => {
    const own = { ...WF["house-build"]!, id: "qurbani", name: "Qurbani", unit: "animal" };
    expect(defaultTemplatesFor(own).report).toBe("delivered-report");
    expect(defaultTemplatesFor({ ...own, instalment: "per_period" as const, cycle: "monthly" as const }).report).toBe("sponsorship-report");
    expect(defaultTemplatesFor({ ...own, name: "Iftar meal", id: "iftar" }).report).toBe("activity-report");
    expect(defaultTemplatesFor({ ...own, cycle: "quarterly" as const }).report).toBe("milestone-report");
  });

  it("gives no feedback template when the workflow switched feedback off", () => {
    expect(defaultTemplatesFor({ ...WF["water-pump"]!, feedback: false }).feedback).toBeNull();
  });
});

describe("resolving a workflow's templates", () => {
  it("uses the defaults from the library when the workflow chose nothing", () => {
    expect(names("orphan-sponsorship")).toEqual(["Sponsorship progress report", "Missed payment reminder", "Feedback request"]);
    expect(Object.values(resolveTemplates(WF["orphan-sponsorship"]!, full.records)).map((p) => p.source)).toEqual(["default", "default", "default"]);
    expect(names("water-pump")).toEqual(["Delivered once report", "none", "Feedback request"]);
  });

  it("says why a slot has no template: not used, or feedback off", () => {
    const pump = resolveTemplates(WF["water-pump"]!, full.records);
    expect(pump.reminder).toMatchObject({ template: null, source: "none" });
    expect(pump.reminder.note).toContain("paid once");
    const off = resolveTemplates({ ...WF["water-pump"]!, feedback: false }, full.records);
    expect(off.feedback.note).toBe("This workflow does not ask for feedback.");
  });

  it("the workflow's own choice wins", () => {
    const mine = run(full, { action: "tpl-save", name: "My pump report", kind: "report", subject: "Hi {{supporter}}", html: "<p>{{report_link}}</p>" });
    const id = mine.value.records.at(-1)!.id;
    const fw = { ...WF["water-pump"]!, reportTemplate: id };
    expect(resolveTemplates(fw, mine.value.records).report).toMatchObject({ source: "chosen", template: { name: "My pump report" } });
  });

  it("a removed choice falls back to the default, and a removed default says to load the full set", () => {
    const mine = run(full, { action: "tpl-save", name: "My pump report", kind: "report", subject: "Hi", html: "<p>{{report_link}}</p>" });
    const id = mine.value.records.at(-1)!.id;
    const fw = { ...WF["water-pump"]!, reportTemplate: id };
    const gone = run(mine.value, { action: "tpl-remove", id }).value;
    expect(resolveTemplates(fw, gone.records).report).toMatchObject({ source: "default", template: { name: "Delivered once report" } });
    const delivered = gone.records.find((t) => t.starter === "delivered-report")!;
    const none = resolveTemplates(fw, run(gone, { action: "tpl-remove", id: delivered.id }).value.records).report;
    expect(none).toMatchObject({ template: null, source: "none" });
    expect(none.note).toContain("Load the full set");
  });

  it("a choice of the wrong kind is ignored", () => {
    const feedback = full.records.find((t) => t.kind === "feedback")!;
    const fw = { ...WF["water-pump"]!, reportTemplate: feedback.id };
    expect(resolveTemplates(fw, full.records).report.source).toBe("default");
  });

  it("with an empty library no slot has a template", () => {
    expect(names("orphan-sponsorship", emptyTemplates())).toEqual(["none", "none", "none"]);
    expect(resolveTemplates(WF["orphan-sponsorship"]!, []).report.note).toContain("Load the full set");
  });
});

describe("where each template is used", () => {
  it("counts the defaults and the choices, once per workflow and slot", () => {
    const used = usedBy(full.records, added.frameworks, added.types);
    const sponsorship = full.records.find((t) => t.starter === "sponsorship-report")!;
    expect(used[sponsorship.id]?.map((u) => u.workflow).sort()).toEqual(["Orphan sponsorship", "Student sponsorship"]);
    const feedback = full.records.find((t) => t.starter === "feedback-request")!;
    expect(used[feedback.id]).toHaveLength(6);
    const unused = full.records.find((t) => t.starter === "invitation-to-continue")!;
    expect(used[unused.id]).toBeUndefined();
  });
});

describe("choosing a template for a workflow", () => {
  const fws = added.frameworks;
  const report = full.records.find((t) => t.starter === "delivered-report")!;
  it("saves the choice, and the default again when it is cleared", () => {
    const r = setTemplateChoice(fws, full.records, "water-pump", "report", report.id) as { frameworks: typeof fws };
    expect(r.frameworks.find((f) => f.id === "water-pump")?.reportTemplate).toBe(report.id);
    expect(r.frameworks.find((f) => f.id === "house-build")?.reportTemplate).toBeUndefined();
    const back = setTemplateChoice(r.frameworks, full.records, "water-pump", "report", "") as { frameworks: typeof fws };
    expect("reportTemplate" in back.frameworks.find((f) => f.id === "water-pump")!).toBe(false);
  });

  it("refuses an unknown workflow, an unknown slot, a missing template and the wrong kind", () => {
    expect(setTemplateChoice(fws, full.records, "nope", "report", report.id)).toEqual({ error: "That workflow is not there any more." });
    expect(setTemplateChoice(fws, full.records, "water-pump", "colour", report.id)).toEqual({ error: "That kind of template is not known." });
    expect(setTemplateChoice(fws, full.records, "water-pump", "report", "TPL-9999")).toEqual({ error: "That template is not there any more." });
    const feedback = full.records.find((t) => t.kind === "feedback")!;
    expect("error" in setTemplateChoice(fws, full.records, "water-pump", "report", feedback.id)).toBe(true);
  });

  it("is accepted by the setup check, and a wrong type is not", () => {
    expect(isFrameworkTemplate({ ...WF["water-pump"]!, reportTemplate: "TPL-0001" })).toBe(true);
    expect(isFrameworkTemplate({ ...WF["water-pump"]!, feedbackTemplate: 5 })).toBe(false);
    expect(isFrameworkTemplate({ ...WF["water-pump"]! })).toBe(true);
  });
});

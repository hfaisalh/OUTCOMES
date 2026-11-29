/**
 * templates.test.ts
 *
 * What it does: tests the requests that change an organisation's templates: save (add and change), remove, add the starters and reset one, with their refusals.
 * Who calls it: vitest. Depends on: templates.ts. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { STARTERS } from "./starters/index";
import { applyTemplateAction, emptyTemplates, MAX_TEMPLATES, type Templates } from "./templates";

const AT = "2026-11-29T10:00:00.000Z", WHO = "Sample Admin";
const body = { action: "tpl-save", name: "Spring report", kind: "report", subject: "Hello {{supporter}}", html: '<p>Hi</p><a href="{{report_link}}">Open</a>' };
const run = (s: Templates, b: Record<string, unknown>, at = AT) => applyTemplateAction(s, b, WHO, at) as { value: Templates; id?: string; warnings: string[]; message: string } & { error?: string };
const made = (b = body) => run(emptyTemplates(), b);

describe("saving a template", () => {
  it("adds it with an ID, version 1, who and when", () => {
    const r = made();
    expect(r.id).toBe("TPL-0001");
    expect(r.value.records[0]).toMatchObject({ id: "TPL-0001", name: "Spring report", kind: "report", version: 1, updatedAt: AT, updatedBy: WHO });
    expect(r.value.counter).toBe(1);
    expect(r.message).toBe("Saved.");
  });

  it("numbers the next one, and never reuses a number after a removal", () => {
    const a = made().value;
    const b = run(a, { ...body, name: "Second" }).value;
    const c = run(b, { action: "tpl-remove", id: "TPL-0002" }).value;
    expect(run(c, { ...body, name: "Third" }).id).toBe("TPL-0003");
  });

  it("changes a template and raises the version, but not when nothing changed", () => {
    const a = made().value;
    const changed = run(a, { ...body, id: "TPL-0001", subject: "New subject" }, "2026-11-30T10:00:00.000Z");
    expect(changed.value.records[0]).toMatchObject({ version: 2, subject: "New subject", updatedAt: "2026-11-30T10:00:00.000Z" });
    const same = run(changed.value, { ...body, id: "TPL-0001", subject: "New subject" });
    expect(same.message).toBe("Nothing changed.");
    expect(same.value.records[0]?.version).toBe(2);
  });

  it("keeps the cleaned HTML and hands back the warnings", () => {
    const r = made({ ...body, html: body.html + "<script>x()</script>" });
    expect(r.value.records[0]?.html).toBe(body.html);
    expect(r.warnings).toEqual(["Removed a script."]);
  });

  it("refuses with the first error in plain words", () => {
    expect(made({ ...body, subject: "{{donor_email}}" }).error).toContain("donor_email");
    expect(made({ ...body, name: "" }).error).toContain("name");
    expect(run(made().value, { ...body, id: "TPL-0099" }).error).toContain("not there");
  });

  it("refuses a second template with the same name, capitals ignored", () => {
    expect(run(made().value, { ...body, name: "SPRING REPORT" }).error).toContain("already exists");
    expect(run(made().value, { ...body, id: "TPL-0001", name: "spring report" }).error).toBeUndefined();
  });

  it("refuses more than the most an organisation may have", () => {
    const full: Templates = { counter: MAX_TEMPLATES, records: Array.from({ length: MAX_TEMPLATES }, (_, i) => ({ id: `TPL-${i}`, name: `T${i}`, kind: "report" as const, subject: "s", html: "<p>x</p>", version: 1, updatedAt: AT, updatedBy: WHO })) };
    expect(run(full, { ...body, name: "One more" }).error).toContain("at most");
  });
});

describe("removing, adding the starters and resetting", () => {
  it("removes a template, and refuses one that is not there", () => {
    expect(run(made().value, { action: "tpl-remove", id: "TPL-0001" }).value.records).toEqual([]);
    expect(run(made().value, { action: "tpl-remove", id: "TPL-0009" }).error).toContain("not there");
  });

  it("adds the nine starters once, and leaves them alone the second time", () => {
    const r = run(emptyTemplates(), { action: "tpl-starters" });
    expect(r.value.records.map((t) => [t.name, t.kind, t.starter])).toEqual(STARTERS.map((s) => [s.name, s.kind, s.key]));
    expect(r.value.records).toHaveLength(9);
    expect(run(r.value, { action: "tpl-starters" }).message).toBe("The starter templates are already there.");
  });

  it("does not clash with a name the organisation already uses", () => {
    const r = run(run(emptyTemplates(), { ...body, name: "Sponsorship progress report" }).value, { action: "tpl-starters" });
    expect(r.value.records.map((t) => t.name)).toContain("Sponsorship progress report (starter)");
    expect(r.value.records).toHaveLength(10);
  });

  it("adds only the starters that are missing, and never touches one that was edited", () => {
    const first = run(emptyTemplates(), { action: "tpl-starters" }).value;
    const edited = run(first, { action: "tpl-save", id: "TPL-0001", name: "My sponsorship report", kind: "report", subject: "Mine", html: "<p>Mine {{report_link}}</p>" }).value;
    const gone = run(edited, { action: "tpl-remove", id: "TPL-0002" }).value;
    const again = run(gone, { action: "tpl-starters" });
    expect(again.message).toBe("Added Delivered once report.");
    expect(again.value.records).toHaveLength(9);
    expect(again.value.records.find((t) => t.id === "TPL-0001")).toMatchObject({ name: "My sponsorship report", subject: "Mine", version: 2 });
  });

  it("resets a template made from a starter, and refuses one that was not", () => {
    const s = run(emptyTemplates(), { action: "tpl-starters" }).value;
    const edited = run(s, { action: "tpl-save", id: "TPL-0001", name: "Sponsorship progress report", kind: "report", subject: "Mine", html: "<p>Mine {{report_link}}</p>" }).value;
    const back = run(edited, { action: "tpl-reset", id: "TPL-0001" });
    expect(back.value.records[0]).toMatchObject({ subject: "Your {{benefit}} update from {{organisation}}", version: 3 });
    expect(run(made().value, { action: "tpl-reset", id: "TPL-0001" }).error).toContain("starter");
  });

  it("answers null for a request that is not a template request", () => {
    expect(applyTemplateAction(emptyTemplates(), { action: "agr-create" }, WHO, AT)).toBeNull();
  });
});

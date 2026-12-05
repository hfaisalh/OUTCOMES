/**
 * templates-page.test.ts
 *
 * What it does: tests the Templates page (DECISIONS 350): the empty page, the list, the form, the palette, the preview (sandboxed, merged with an invented gift, in HTML or plain text), the checks, and that nothing pasted can reach the preview as a script.
 * Who calls it: vitest. Depends on: the page files in app/templates and the pure rules in modules/22-templates. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { addStarterWorkflows } from "../../modules/02-project-rules/workflows";
import { starterOutcomeTypes } from "../../modules/05-outcomes/outcome-types";
import { emptyTemplates, applyTemplateAction, type Templates } from "../../modules/22-templates/templates";
import type { View } from "../shared/pages";
import { templatesPage } from "./templates-page";
import { noTemplatesUi, openTemplate, isDirty } from "./templates-ui";

const GOOD = { action: "tpl-save", name: "Spring report", kind: "report", subject: "Hello {{supporter}}", html: '<p>Dear {{supporter}}</p>{{#if behind}}<p>We have not received your payment.</p>{{/if}}<a href="{{report_link}}">Open</a>' };
const made = (b: Record<string, unknown> = GOOD, from: Templates = emptyTemplates()): Templates => (applyTemplateAction(from, b, "Sam", "2026-11-29T10:00:00.000Z") as { value: Templates }).value;
const view = (templates: Templates, ui = noTemplatesUi(), extra: Partial<View> = {}): View => ({ templates, tplUi: ui, outcomeTypes: [], kindFeatures: {}, ...extra }) as View;
const open = (t: Templates, id = "TPL-0001") => { const ui = noTemplatesUi(); openTemplate(ui, t.records.find((x) => x.id === id)); return ui; };
const srcdoc = (html: string): string => (/srcdoc="([^"]*)"/.exec(html)?.[1] ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

describe("the page with nothing in it", () => {
  it("invites a person to add the starters or make a template, and shows no form", () => {
    const html = templatesPage(view(emptyTemplates()), noTemplatesUi());
    expect(html).toContain("<h1>Templates</h1>");
    expect(html).toContain("Load the full set");
    expect(html).toContain('data-tpl="new"');
    expect(html).toContain("Nothing is sent from this page");
    expect(html).not.toContain('id="tp-html"');
  });

  it("offers only the starters that are missing", () => {
    const all = made({ action: "tpl-starters" });
    expect(templatesPage(view(all), noTemplatesUi())).not.toContain('data-tpl="starters"');
    expect(templatesPage(view(made()), noTemplatesUi())).toContain("Load the full set");
  });
});

describe("the list and the form", () => {
  const t = made();

  it("lists each template with what it is for and its version, and marks the open one", () => {
    const html = templatesPage(view(t, open(t)), open(t));
    expect(html).toContain("Spring report");
    expect(html).toContain("Progress report &middot; version 1");
    expect(html).toContain('aria-current="true"');
  });

  it("fills the form with the draft, escaped, and labels every control", () => {
    const ui = open(t);
    ui.name = 'A "<b>" name';
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain('value="A &quot;&lt;b&gt;&quot; name"');
    for (const label of ["Name", "What it is for", "Subject", "HTML of the email (paste it from your email tool)"]) expect(html).toContain(`<span>${label}</span>`);
  });

  it("offers every field and condition as a button that inserts it, and the details switched on for the report", () => {
    const ui = open(t);
    const types = [{ id: "t1", name: "T", fields: [{ id: "school-year", label: "School year", kind: "text", required: false, inReport: true }] }] as never;
    const html = templatesPage(view(t, ui, { outcomeTypes: types }), ui);
    expect(html).toContain('data-text="{{supporter}}"');
    expect(html).toContain('data-text="{{#if behind}}{{/if}}"');
    expect(html).toContain('data-text="{{beneficiary.school_year}}"');
    expect(html).not.toContain("{{donor_email}}");
  });

  it("says when the draft is not saved, and offers Reset only for a template made from a starter", () => {
    const ui = open(t);
    expect(isDirty(ui, t.records[0])).toBe(false);
    ui.subject = "Changed";
    expect(isDirty(ui, t.records[0])).toBe(true);
    expect(templatesPage(view(t, ui), ui)).not.toContain('hidden>Not saved') ;
    expect(templatesPage(view(t, ui), ui)).not.toContain('data-tpl="reset"');
    const starters = made({ action: "tpl-starters" });
    expect(templatesPage(view(starters, open(starters)), open(starters))).toContain('data-tpl="reset"');
  });

  it("asks twice before removing", () => {
    const ui = open(t);
    expect(templatesPage(view(t, ui), ui)).toContain('data-tpl="remove-ask"');
    ui.confirmRemove = true;
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain("Yes, remove it");
    expect(html).toContain("Keep it");
  });

  it("shows a refusal and a note in words", () => {
    const ui = open(t);
    ui.error = "A template with that name already exists.";
    ui.note = "Saved.";
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain('role="alert">A template with that name already exists.');
    expect(html).toContain('role="status">Saved.');
  });
});

describe("the preview", () => {
  const t = made();

  it("draws the email in a frame that is allowed to do nothing, merged with an invented gift", () => {
    const ui = open(t);
    const html = templatesPage(view(t, ui), ui);
    expect(html).toMatch(/<iframe class="tp-frame desktop" style="height:\d+px" title="Preview of the email" sandbox="" srcdoc="/);
    expect(srcdoc(html)).toContain("Dear Sample Supporter A");
    expect(srcdoc(html)).toContain('href="https://reports.example.org/r/sample"');
    expect(html).toContain("<b>Subject:</b> Hello Sample Supporter A");
  });

  it("shows a section only when its condition is switched on", () => {
    const ui = open(t);
    expect(srcdoc(templatesPage(view(t, ui), ui))).not.toContain("not received your payment");
    ui.flags["behind"] = true;
    const html = templatesPage(view(t, ui), ui);
    expect(srcdoc(html)).toContain("not received your payment");
    expect(html).toMatch(/checked[^>]*data-tpl-flag="behind"|data-tpl-flag="behind"[^>]*checked/);
  });

  it("switches the width and the view, and marks the one in use", () => {
    const ui = open(t);
    ui.width = "mobile";
    expect(templatesPage(view(t, ui), ui)).toContain('class="tp-frame mobile"');
    expect(templatesPage(view(t, ui), ui)).toMatch(/data-w="mobile" aria-pressed="true"/);
    ui.mode = "text";
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain('<pre class="tp-text"');
    expect(html).toContain("Dear Sample Supporter A");
    expect(html).not.toContain("<iframe");
  });

  it("never lets a pasted script, handler or unsafe link reach the frame, and says what was removed", () => {
    const ui = open(t);
    ui.html = '<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a><iframe src="https://evil.example"></iframe>{{report_link}}';
    const html = templatesPage(view(t, ui), ui);
    const doc = srcdoc(html);
    expect(doc).not.toMatch(/<script|onclick|javascript:|<iframe/i);
    for (const w of ["Removed a script.", "Removed an event handler (onclick).", "Removed a link that is not http, https or mailto.", "Removed a iframe."]) expect(html).toContain(w);
  });

  it("escapes a value so it cannot become markup", () => {
    const ui = open(t);
    ui.html = "<p>{{supporter}}</p>";
    ui.subject = "<i>{{supporter}}</i>";
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain("&lt;i&gt;Sample Supporter A&lt;/i&gt;");
  });

  it("lists the checks with a label, not by colour alone", () => {
    const ui = open(t);
    ui.html = "<p>{{donor_email}}</p>{{#if behind}}x";
    const html = templatesPage(view(t, ui), ui);
    expect(html).toContain('<span class="pill review">Error</span>');
    expect(html).toContain("{{donor_email}} is not a field Amal Platform knows");
    expect(html).toContain("is never closed");
    ui.html = "<p>Hi</p>";
    expect(templatesPage(view(t, ui), ui)).toContain("There is no {{report_link}}");
  });

  it("draws the sample photo inside the page, so no address is called", () => {
    const ui = open(made({ ...GOOD, html: '{{#if has_photo}}<img src="{{beneficiary_photo}}" alt="x">{{/if}}<a href="{{report_link}}">o</a>' }));
    ui.flags["has_photo"] = true;
    const t2 = made({ ...GOOD, html: '{{#if has_photo}}<img src="{{beneficiary_photo}}" alt="x">{{/if}}<a href="{{report_link}}">o</a>' });
    expect(srcdoc(templatesPage(view(t2, ui), ui))).toMatch(/<img src="data:image\/svg\+xml,/);
  });

  it("asks for the HTML when there is none", () => {
    const ui = open(t);
    ui.html = "";
    expect(templatesPage(view(t, ui), ui)).toContain("Paste the HTML of the email to see it here.");
  });
});

describe("where a template is used", () => {
  it("says which workflows use each template, counting the defaults, and says when none does", () => {
    const full = made({ action: "tpl-starters" });
    const added = addStarterWorkflows([], starterOutcomeTypes());
    const html = templatesPage(view(full, noTemplatesUi(), { frameworks: added.frameworks, outcomeTypes: added.types }), noTemplatesUi());
    expect(html).toContain("Used by Orphan sponsorship, Student sponsorship");
    expect(html).toContain("Used by Water pump, House build");
    expect(html).toMatch(/Used by [^<]*, [^<]*, [^<]* and 3 more/); // the feedback request: six workflows, three shown
    expect(html).toContain('title="Used by Orphan sponsorship (feedback request)');
    expect(html).toContain("Not used by a workflow yet");
  });
});

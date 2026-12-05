/**
 * validate.test.ts
 *
 * What it does: tests the check made before a template is saved: what refuses the save (errors), what only warns, and that what is kept is the cleaned HTML. Also tests the plain-text version and that every starter template is clean.
 * Who calls it: vitest. Depends on: validate.ts, starters.ts, plain-text.ts, render.ts. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { sampleFlags, sampleValues } from "./fields";
import { toPlainText } from "./plain-text";
import { renderTemplate } from "./render";
import { STARTERS } from "./starters/index";
import { knownOf, MAX_HTML_BYTES, validateTemplate } from "./validate";

const ok = { name: "Mine", kind: "report", subject: "Update for {{supporter}}", html: '<p>Hi {{supporter}}</p><a href="{{report_link}}">Open</a>' };
const errors = (d: Partial<typeof ok>, extras: { id: string; label: string }[] = []) => validateTemplate({ ...ok, ...d }, extras).messages.filter((m) => m.level === "error").map((m) => m.text);

describe("checking a template", () => {
  it("accepts a good template", () => {
    const r = validateTemplate(ok);
    expect(r.ok).toBe(true);
    expect(r.messages).toEqual([]);
    expect(r.html).toBe(ok.html);
  });

  it("refuses a missing name, subject or HTML, and a kind that is not known", () => {
    expect(errors({ name: " " })[0]).toContain("name");
    expect(errors({ subject: "" })[0]).toContain("subject");
    expect(errors({ html: "  " })[0]).toContain("Paste");
    expect(errors({ kind: "newsletter" })[0]).toContain("what the template is for");
    expect(errors({ name: "x".repeat(81) })[0]).toContain("too long");
    expect(errors({ subject: "x".repeat(151) })[0]).toContain("too long");
  });

  it("refuses a field or condition AMAL Platform does not know, in the body or the subject", () => {
    expect(errors({ html: "<p>{{donor_email}}</p>" })[0]).toContain("{{donor_email}}");
    expect(errors({ subject: "Hi {{donor_phone}}" })[0]).toContain("Subject:");
    expect(errors({ html: "{{#if rich}}x{{/if}}" })[0]).toContain("condition");
  });

  it("refuses a section never closed, and a section in the subject", () => {
    expect(errors({ html: "{{#if behind}}<p>x</p>" })[0]).toContain("never closed");
    expect(errors({ subject: "{{#if behind}}Late{{/if}}" })[0]).toContain("one line of plain text");
  });

  it("refuses HTML over 200 KB", () => {
    const r = validateTemplate({ ...ok, html: "a".repeat(MAX_HTML_BYTES + 1) });
    expect(r.ok).toBe(false);
    expect(r.messages[0]?.text).toContain("too big");
  });

  it("accepts a beneficiary detail only when it is switched on for the report", () => {
    const html = "<p>{{beneficiary.school_year}}</p>";
    expect(errors({ html })[0]).toContain("beneficiary.school_year");
    expect(errors({ html }, [{ id: "school-year", label: "School year" }])).toEqual([]);
  });

  it("warns, does not refuse, when a report or feedback has no report link, but not for a reminder", () => {
    const w = (kind: string) => validateTemplate({ ...ok, kind, html: "<p>Hi</p>" }).messages;
    expect(w("report")).toEqual([{ level: "warning", text: "There is no {{report_link}}, so the donor has no way to open the full report." }]);
    expect(w("feedback")).toHaveLength(1);
    expect(w("reminder")).toEqual([]);
  });

  it("keeps the cleaned HTML and warns about what was removed", () => {
    const r = validateTemplate({ ...ok, html: ok.html + "<script>alert(1)</script>" });
    expect(r.ok).toBe(true);
    expect(r.html).toBe(ok.html);
    expect(r.messages).toEqual([{ level: "warning", text: "Removed a script." }]);
  });
});

describe("the starter templates", () => {
  const known = knownOf([]);
  it("are clean: no error and no warning, and each report or feedback has a report link", () => {
    for (const s of STARTERS) { const r = validateTemplate(s); expect(r.messages, s.name).toEqual([]); expect(r.html, s.name).toBe(s.html); }
  });

  it("merge the sample gift with nothing left over", () => {
    for (const s of STARTERS) {
      const out = renderTemplate(s.html, known, { values: sampleValues(), flags: sampleFlags() });
      expect(out.problems, s.name).toEqual([]);
      expect(out.text.replace(/<style[\s\S]*?<\/style>/gi, ""), s.name).not.toMatch(/\{\{|\}\}/);
      expect(out.text).toContain("Sample Foundation");
    }
  });

  it("show the reminder only when payments are behind", () => {
    const r = STARTERS[0]!;
    const text = (behind: boolean) => renderTemplate(r.html, known, { values: sampleValues(), flags: { ...sampleFlags(), behind } }).text;
    expect(text(false)).not.toContain("detached");
    expect(text(true)).toContain("detached from you");
  });

  it("hold no em dash and no name of an organisation", () => {
    for (const s of STARTERS) expect(s.html + s.subject + s.name).not.toMatch(/\u2014|Minhaj|the organisation/);
  });
});

describe("the plain-text version", () => {
  it("makes lines of paragraphs, keeps a link's address and drops the tags and styles", () => {
    const t = toPlainText('<style>a{b:c}</style><p>Dear Sam,</p><p>Thanks &amp; regards<br>The team</p><a href="https://example.org/r">See the report</a><ul><li>One</li><li>Two</li></ul>');
    expect(t).toBe("Dear Sam,\nThanks & regards\nThe team\nSee the report (https://example.org/r)\n- One\n- Two");
  });

  it("keeps one blank line at most and shows a bare link once", () => {
    expect(toPlainText('<p>a</p><p></p><p></p><p>b</p><a href="https://x.example">https://x.example</a>')).toBe("a\n\nb\nhttps://x.example");
  });

  it("is made from the finished HTML of a starter", () => {
    const s = STARTERS[0]!;
    const text = toPlainText(renderTemplate(s.html, knownOf([]), { values: sampleValues(), flags: { ...sampleFlags(), behind: true } }).text);
    expect(text).toContain("Dear Sample Supporter A,");
    expect(text).toContain("See the full report (https://reports.example.org/r/sample)");
    expect(text).not.toMatch(/<|>/);
  });
});

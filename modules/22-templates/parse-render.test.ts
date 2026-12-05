/**
 * parse-render.test.ts
 *
 * What it does: tests how the words of a template are read and merged: fields, sections shown or hidden by a condition, what is refused, and that a value can never become markup.
 * Who calls it: vitest. Depends on: parse.ts, render.ts, fields.ts. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { catalogue, sampleFlags, sampleValues } from "./fields";
import { fieldsUsed, parseTemplate } from "./parse";
import { escapeHtml, renderTemplate } from "./render";

const c = catalogue([]);
const known = { fields: new Set(c.fields.map((f) => f.id)), conditions: new Set(c.conditions.map((x) => x.id)) };
const gift = (flags: Record<string, boolean> = {}, values: Record<string, string> = {}) => ({ values: { ...sampleValues(), ...values }, flags: { ...sampleFlags(), ...flags } });

describe("reading a template", () => {
  it("reads fields and sections into a tree", () => {
    const r = parseTemplate("Dear {{supporter}} {{#if behind}}pay {{amount}}{{/if}}!", known);
    expect(r.problems).toEqual([]);
    expect(r.nodes.map((n) => n.t)).toEqual(["text", "field", "text", "section", "text"]);
    expect(fieldsUsed(r.nodes)).toEqual(["supporter", "amount"]);
  });

  it("allows spaces inside the braces and nested sections", () => {
    expect(parseTemplate("{{ #if behind }}{{#unless has_photo}}x{{/unless}}{{ /if }}", known).problems).toEqual([]);
  });

  it("refuses a field it does not know, in plain words", () => {
    const r = parseTemplate("Hi {{supporter_email}}", known);
    expect(r.problems.map((p) => p.kind)).toEqual(["unknown-field"]);
    expect(r.problems[0]?.text).toContain("not a field AMAL Platform knows");
  });

  it("refuses a condition it does not know", () => {
    expect(parseTemplate("{{#if rich}}x{{/if}}", known).problems.map((p) => p.kind)).toEqual(["unknown-condition"]);
  });

  it("reports a section that is never closed, and a close that was never opened", () => {
    expect(parseTemplate("{{#if behind}}x", known).problems.map((p) => p.kind)).toEqual(["unclosed"]);
    expect(parseTemplate("x{{/if}}", known).problems.map((p) => p.kind)).toEqual(["stray-close"]);
    expect(parseTemplate("{{#if behind}}x{{/unless}}", known).problems.map((p) => p.kind)).toContain("stray-close");
  });

  it("reports braces that are not a field or a section", () => {
    expect(parseTemplate("{{Supporter Name}} and {{#each x}}", known).problems.map((p) => p.kind)).toEqual(["bad-braces", "bad-braces"]);
    expect(parseTemplate("a {{ b", known).problems.map((p) => p.kind)).toEqual(["bad-braces"]);
  });
});

describe("merging a gift in", () => {
  it("fills fields and keeps or drops a section by its condition", () => {
    const t = "Dear {{supporter}}.{{#if behind}} Late.{{/if}}{{#unless behind}} On time.{{/unless}}";
    expect(renderTemplate(t, known, gift({ behind: false })).text).toBe("Dear Sample Supporter A. On time.");
    expect(renderTemplate(t, known, gift({ behind: true })).text).toBe("Dear Sample Supporter A. Late.");
  });

  it("drops everything inside a section that is off, including nested fields", () => {
    expect(renderTemplate("a{{#if has_photo}}b{{#if behind}}c{{/if}}{{beneficiary_first_name}}{{/if}}d", known, gift({ has_photo: false, behind: true })).text).toBe("ad");
  });

  it("leaves a field with no value empty, never as {{field}}", () => {
    expect(renderTemplate("[{{beneficiary_photo}}]", known, gift()).text).toBe("[]");
  });

  it("escapes a value when it goes into HTML, so it can never become markup", () => {
    const r = renderTemplate("<p>{{supporter}}</p>", known, gift({}, { supporter: `<script>alert("x")</script> & 'q'` }));
    expect(r.text).toBe("<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;q&#39;</p>");
    expect(escapeHtml("a<b")).toBe("a&lt;b");
  });

  it("keeps a subject on one line and does not escape it as HTML", () => {
    expect(renderTemplate("Hi {{supporter}}", known, gift({}, { supporter: "A & B\r\nBcc: x@example.org" }), false).text).toBe("Hi A & B Bcc: x@example.org");
  });

  it("leaves the CSS of a style block alone: its curly brackets are not fields and are never refused", () => {
    const css = "<style>@media (max-width:600px){.a{color:red}}</style><p>{{supporter}}</p>";
    const r = renderTemplate(css, known, gift());
    expect(r.problems).toEqual([]);
    expect(r.text).toBe("<style>@media (max-width:600px){.a{color:red}}</style><p>Sample Supporter A</p>");
    expect(renderTemplate("<style>a{b:c}</style>{{nope}}", known, gift()).problems.map((p) => p.kind)).toEqual(["unknown-field"]);
  });
});

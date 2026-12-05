/**
 * starters.test.ts
 *
 * What it does: tests the library of starter templates (DECISIONS 351): that it covers every moment of the flows, that each template is valid and safe as it stands, and that each one renders cleanly with the invented sample gift under every combination of its conditions.
 * Who calls it: vitest. Depends on: the library, the catalogue, the checks, the renderer and the plain-text maker. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { catalogue, CONDITIONS, sampleFlags, sampleValues } from "../fields";
import { fieldsUsed, parseTemplate } from "../parse";
import { toPlainText } from "../plain-text";
import { renderTemplate } from "../render";
import { knownOf, validateTemplate } from "../validate";
import { STARTERS, starterByKey } from "./index";

const known = knownOf([]);
const values = sampleValues();
const ids = CONDITIONS.map((c) => c.id);
// Every combination of the conditions: 2 to the power of their number (6 now, so 64 combinations).
const noCss = (html: string): string => html.replace(/<style[\s\S]*?<\/style>/gi, ""); // the CSS has curly brackets of its own
const combos = Array.from({ length: 1 << ids.length }, (_, n) => Object.fromEntries(ids.map((id, i) => [id, (n & (1 << i)) !== 0])));

describe("the library", () => {
  it("has nine templates with their own keys and names, covering the reports, the notes about payments and the end", () => {
    expect(STARTERS.map((s) => s.key)).toEqual(["sponsorship-report", "delivered-report", "milestone-report", "activity-report", "missed-payment", "sponsorship-released", "renewal-invitation", "feedback-request", "invitation-to-continue"]);
    expect(new Set(STARTERS.map((s) => s.key)).size).toBe(9);
    expect(new Set(STARTERS.map((s) => s.name.toLowerCase())).size).toBe(9);
    expect(STARTERS.filter((s) => s.kind === "report")).toHaveLength(4);
    expect(STARTERS.filter((s) => s.kind === "reminder")).toHaveLength(3);
    expect(STARTERS.filter((s) => s.kind === "feedback")).toHaveLength(2);
    expect(starterByKey("missed-payment")?.name).toBe("Missed payment reminder");
    expect(starterByKey("nope")).toBeUndefined();
  });

  it("says what each is for", () => {
    for (const s of STARTERS) expect(s.use.length, s.key).toBeGreaterThan(20);
  });
});

describe.each(STARTERS)("the starter $key", (s) => {
  it("passes every check with no warning, and the cleaner changes nothing in it", () => {
    const r = validateTemplate(s);
    expect(r.messages).toEqual([]);
    expect(r.html).toBe(s.html);
  });

  it("uses only fields and conditions the catalogue allows", () => {
    expect(parseTemplate(s.html, known).problems).toEqual([]);
    expect(parseTemplate(s.subject, known).problems).toEqual([]);
    const allowed = new Set(catalogue().fields.map((f) => f.id));
    for (const f of fieldsUsed(parseTemplate(s.html, known).nodes)) expect(allowed.has(f), f).toBe(true);
  });

  it("renders cleanly under every combination of conditions: no braces left, a subject, readable plain text", () => {
    for (const flags of combos) {
      const html = renderTemplate(s.html, known, { values, flags }).text;
      const subject = renderTemplate(s.subject, known, { values, flags }, false).text;
      const text = toPlainText(html);
      expect(noCss(html), JSON.stringify(flags)).not.toMatch(/\{\{|\}\}/);
      expect(subject.trim().length).toBeGreaterThan(5);
      expect(subject).not.toMatch(/\{\{|\}\}|<|>/);
      expect(text).not.toMatch(/[<>]|\{\{|\}\}|&nbsp;|&amp;nbsp/);
      expect(text).toContain("Sent by Sample Foundation");
      expect(text).toContain("Dear Sample Supporter A,");
    }
  });

  it("shows a section only when its condition is true", () => {
    const used = ids.filter((c) => s.html.includes(`{{#if ${c}}}`));
    for (const c of used) {
      const off = renderTemplate(s.html, known, { values, flags: { ...sampleFlags(), [c]: false } }).text;
      const on = renderTemplate(s.html, known, { values, flags: { ...sampleFlags(), [c]: true } }).text;
      expect(on, c).not.toBe(off);
      expect(on.length, c).toBeGreaterThan(off.length);
    }
  });

  it("is built to be read everywhere: a table layout at most 600 wide, alt text on every picture, a phone and a dark mode block, links only to AMAL Platform's own fields", () => {
    expect(s.html).toContain('role="presentation"');
    expect(s.html).toContain('width="600"');
    expect(s.html).toContain("max-width:620px");
    expect(s.html).toContain("prefers-color-scheme:dark");
    for (const img of s.html.match(/<img\b[^>]*>/g) ?? []) expect(img).toMatch(/alt="[^"]+"/);
    for (const href of s.html.match(/href="[^"]*"/g) ?? []) expect(href).toMatch(/^href="\{\{(report_link|giving_link)\}\}"$/);
    expect(s.html).not.toMatch(/<script|<form|<iframe|@import|url\(|\son[a-z]+\s*=/i);
  });

  it("is neutral: no organisation named, no em dash, no donor contact detail", () => {
    const all = s.html + s.subject + s.name + s.use;
    expect(all).not.toMatch(/—|Minhaj|MWF|assalam/i);
    expect(all).not.toMatch(/\{\{[^}]*(email|phone|address|surname|birth|passport|national|location|place)[^}]*\}\}/i);
  });
});

describe("what the library says in plain text", () => {
  it("reads well: the greeting, the link written out beside its words, and the payment note when behind", () => {
    const report = starterByKey("sponsorship-report")!;
    const text = toPlainText(renderTemplate(report.html, known, { values, flags: { ...sampleFlags(), behind: true, last_report: true } }).text);
    expect(text).toContain("See the full report (https://reports.example.org/r/sample)");
    expect(text).toContain("We have not received your latest payment. If it does not go through, this sponsorship will be detached from you.");
    expect(text).toContain("This is the last update for this gift.");
    expect(text).toContain("Your gift GBP 20 a month, since 01/07/26");
  });

  it("the missed payment note carries the grace days, the released notice thanks and invites, the renewal states the day", () => {
    const flags = sampleFlags();
    const t = (key: string): string => toPlainText(renderTemplate(starterByKey(key)!.html, known, { values, flags }).text);
    expect(t("missed-payment")).toContain("You have 15 days.");
    expect(t("sponsorship-released")).toContain("Start again (https://giving.example.org/give)");
    expect(t("renewal-invitation")).toContain("until 27/01/27");
    expect(t("delivered-report")).toContain("PMP-0007");
    expect(t("invitation-to-continue")).toContain("Give again (https://giving.example.org/give)");
  });
});

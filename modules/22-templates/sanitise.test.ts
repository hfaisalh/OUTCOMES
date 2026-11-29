/**
 * sanitise.test.ts
 *
 * What it does: tests that pasted HTML is made safe: scripts, frames, forms, event handlers, unsafe links and images, unsafe styles and broken tags are removed, what an email needs is kept, and the person is told what was taken out.
 * Who calls it: vitest. Depends on: sanitise.ts. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { sanitiseHtml } from "./sanitise";

const clean = (h: string) => sanitiseHtml(h).html;

describe("what is kept", () => {
  it("keeps a table layout with inline styles, a link and an image", () => {
    const h = '<table width="600" cellpadding="0" style="background:#fff"><tr><td align="center" style="padding:8px"><a href="https://example.org/x">Open</a><img src="https://example.org/a.png" alt="A" width="100"></td></tr></table>';
    expect(clean(h)).toBe(h);
  });

  it("keeps a whole document, a style block, a mailto link, and our own link and photo fields", () => {
    const h = '<html><head><meta charset="utf-8"><title>T</title><style>.a{color:#123}</style></head><body><a href="mailto:a@example.org">m</a><a href="{{report_link}}">r</a><img src="{{beneficiary_photo}}" alt=""></body></html>';
    expect(clean(h)).toBe(h);
  });

  it("keeps sections written around whole elements", () => {
    expect(clean("{{#if behind}}<p>Late</p>{{/if}}")).toBe("{{#if behind}}<p>Late</p>{{/if}}");
  });

  it("adds rel to a link that opens a new tab", () => {
    expect(clean('<a href="https://example.org" target="_blank">x</a>')).toContain('rel="noopener noreferrer"');
  });
});

describe("what is removed", () => {
  it("removes a script with everything inside it, and says so", () => {
    const r = sanitiseHtml('<p>a</p><script>alert(1)</script><p>b</p>');
    expect(r.html).toBe("<p>a</p><p>b</p>");
    expect(r.removed).toEqual(["Removed a script."]);
  });

  it("removes frames, objects, embeds, svg and templates with their content", () => {
    for (const t of ["iframe", "object", "embed", "svg", "template", "applet", "noscript"]) expect(clean(`<p>a</p><${t}>X</${t}><p>b</p>`), t).toBe("<p>a</p><p>b</p>");
  });

  it("removes a form and its fields but keeps the words", () => {
    const r = sanitiseHtml('<form action="https://evil.example"><input name="x"><button>Go</button>Hello</form>');
    expect(r.html).toBe("Go" + "Hello");
    expect(r.removed[0]).toContain("form");
  });

  it("removes event handlers", () => {
    const r = sanitiseHtml('<p onclick="x()" ONMOUSEOVER=y()>a</p>');
    expect(r.html).toBe("<p>a</p>");
    expect(r.removed).toEqual(["Removed an event handler (onclick).", "Removed an event handler (onmouseover)."]);
  });

  it("removes a link that is not http, https or mailto, however it is disguised", () => {
    for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "jav&#x61;script:alert(1)", "java\tscript:alert(1)", "data:text/html,x", "vbscript:x", "tel:123", "//evil.example", "/relative", "#top", "{{supporter}}", "{{ supporter }}x"]) expect(clean(`<a href="${bad}">x</a>`), bad).toBe("<a>x</a>");
  });

  it("removes an image that is not an https link, including data: images and http", () => {
    for (const bad of ["data:image/png;base64,AAAA", "http://example.org/a.png", "javascript:x", "ftp://x"]) expect(clean(`<img src="${bad}">`), bad).toBe("<img>");
  });

  it("removes an unsafe inline style and unsafe rules in a style block", () => {
    expect(clean('<p style="width:expression(alert(1))">a</p>')).toBe("<p>a</p>");
    expect(clean('<p style="background:url(javascript:x)">a</p>')).toBe("<p>a</p>");
    expect(clean("<style>@import url(https://x.example/a.css); a{b:c}</style>")).toBe("<style> a{b:c}</style>");
    expect(clean("<style>a{background:url(data:x)}</style>")).toBe("<style>a{background:none}</style>");
    expect(clean("<style>a{behavior:url(x)}</style>")).toContain("blocked:");
  });

  it("removes comments, including conditional comments, a doctype and a redirecting meta tag", () => {
    expect(clean("<!DOCTYPE html><!--[if mso]><p>x</p><![endif]--><p>a</p><!-- unfinished")).toBe("<p>a</p>");
    const r = sanitiseHtml('<meta http-equiv="refresh" content="0;url=https://evil.example"><p>a</p>');
    expect(r.html).toBe("<p>a</p>");
    expect(r.removed[0]).toContain("meta");
  });

  it("removes data attributes, unknown attributes and unknown tags but keeps the words", () => {
    expect(clean('<p data-x="1" foo="2">a<blink>b</blink></p>')).toBe("<p>ab</p>");
  });

  it("turns a bracket that is not a tag into text, so a broken tag cannot be completed", () => {
    expect(clean("1 < 2")).toBe("1 &lt; 2");
    expect(clean("<scr<script>ipt>alert(1)</scr</script>ipt>")).not.toMatch(/<script/i);
    expect(clean('<a href="x" ')).toBe('&lt;a href="x" ');
  });

  it("tells the person how many times something was removed", () => {
    expect(sanitiseHtml("<script>a</script><script>b</script>").removed).toEqual(["Removed a script (2 times)."]);
  });
});

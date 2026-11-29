/**
 * sanitise.ts
 *
 * What it does: cleans the HTML a person pastes into a template (DECISIONS 350), so it is safe to preview and to email. It keeps what an email needs (tables, text, images, links, styles) and takes out anything that can run code or call something else: scripts, frames, forms, event handlers, links that are not http, https or mailto, and images that are not https. It tells the person what it took out.
 * Who calls it: validate.ts, which the server runs on every save, so what is stored is always clean, and the Templates page for the preview. Depends on: nothing. Pure: text in, text out, no browser needed, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the pasted HTML in; the clean HTML and a list of what was removed out.
 *
 * Rules:
 * - Rule: only a known list of tags and attributes is kept. Everything else is removed, so a tag nobody thought of is removed too. Scripts, frames, objects, embeds, svg and the like are removed with everything inside them.
 * - Rule: a link may only go to http, https or mailto, and an image only to https. The one exception is the link and photo fields written by OUTCOMES itself ({{report_link}}, {{beneficiary_photo}} and {{giving_link}}), which have no value yet when the template is written. No other field may start an address, because a donor's name could be made to read as a script.
 * - Rule: a style that could run code or load something from another kind of address is removed. Comments are removed.
 * - Rule: a pair of angle brackets that is not a tag is turned into text, so a broken tag can never be completed by what follows it.
 */

export interface Cleaned { html: string; removed: string[] }

const ALLOWED_TAGS = new Set(["html", "head", "body", "title", "style", "meta", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "colgroup", "col", "div", "span", "p", "br", "hr", "a", "img", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "strong", "b", "em", "i", "u", "s", "small", "sup", "sub", "blockquote", "center", "font", "pre", "code", "section", "article", "header", "footer", "main", "span"]);
const DROP_WITH_CONTENT = new Set(["script", "iframe", "object", "embed", "applet", "noscript", "svg", "math", "template", "frameset", "frame"]);
const ALLOWED_ATTRS = new Set(["style", "class", "id", "align", "valign", "width", "height", "bgcolor", "border", "cellpadding", "cellspacing", "colspan", "rowspan", "dir", "lang", "title", "role", "alt", "href", "src", "target", "rel", "color", "face", "size", "bordercolor", "nowrap", "scope", "abbr", "charset", "name", "content", "http-equiv"]);
const OWN_LINKS = /^\{\{\s*(report_link|beneficiary_photo|giving_link)\s*\}\}/;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", colon: ":", tab: "\t", newline: "\n", nbsp: " " };
// What a browser would read an attribute as, so "jav&#x61;script:" is seen as javascript:.
const decode = (s: string): string => s.replace(/&#x([0-9a-f]+);?/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16) || 32)).replace(/&#(\d+);?/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10) || 32)).replace(/&([a-z]+);?/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m);
const plain = (v: string): string => decode(v).replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\ufeff]/g, "");

const safeLink = (v: string): boolean => OWN_LINKS.test(v.trim()) || /^(https?:|mailto:)/i.test(plain(v));
const safeImage = (v: string): boolean => OWN_LINKS.test(v.trim()) || /^https:/i.test(plain(v));
const UNSAFE_STYLE = /expression\s*\(|(java|vb)script\s*:|behaviou?r\s*:|-moz-binding|@import|url\(\s*['"]?\s*(?!https?:)/i;

// Style rules inside a <style> block: anything that could run code or fetch from another kind of address goes.
function cleanCss(css: string, note: (m: string) => void): string {
  const out = css.replace(/@import[^;{]*;?/gi, () => { note("an @import in a style"); return ""; })
    .replace(/expression\s*\(|(?:java|vb)script\s*:|behaviou?r\s*:|-moz-binding\s*:/gi, () => { note("an unsafe style"); return "blocked:"; })
    .replace(/url\(\s*(['"]?)(?!https?:)[^)]*\)/gi, () => { note("an unsafe style"); return "none"; });
  return out.replace(/<\/?[a-z!][^>]*>/gi, "");
}

export function sanitiseHtml(src: string): Cleaned {
  const removed = new Map<string, number>();
  const note = (m: string): void => void removed.set(m, (removed.get(m) ?? 0) + 1);
  const lower = src.toLowerCase();
  let out = "", i = 0;
  while (i < src.length) {
    const lt = src.indexOf("<", i);
    if (lt < 0) { out += src.slice(i); break; }
    out += src.slice(i, lt);
    if (src.startsWith("<!--", lt)) { const end = src.indexOf("-->", lt + 4); i = end < 0 ? src.length : end + 3; continue; }
    if (src[lt + 1] === "!" || src[lt + 1] === "?") { const end = src.indexOf(">", lt); i = end < 0 ? src.length : end + 1; continue; }
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/.exec(src.slice(lt, lt + 20000));
    if (!m) { out += "&lt;"; i = lt + 1; continue; } // not a tag: it is text
    i = lt + m[0].length;
    const closing = m[1] === "/", name = (m[2] as string).toLowerCase(), attrs = m[3] as string;
    if (DROP_WITH_CONTENT.has(name)) {
      if (!closing) { const end = lower.indexOf(`</${name}`, i); const stop = end < 0 ? src.length : src.indexOf(">", end) + 1 || src.length; i = stop; note(`a ${name}`); }
      continue;
    }
    if (name === "style" && !closing) {
      const end = lower.indexOf("</style", i), css = src.slice(i, end < 0 ? src.length : end);
      out += `<style>${cleanCss(css, note)}</style>`;
      i = end < 0 ? src.length : (src.indexOf(">", end) + 1 || src.length);
      continue;
    }
    if (name === "style") continue;
    if (!ALLOWED_TAGS.has(name)) { note(`the tag ${name}`); continue; }
    if (closing) { out += `</${name}>`; continue; }
    const kept: string[] = [];
    let tagOk = true;
    for (const a of attrs.matchAll(/([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      const key = (a[1] as string).toLowerCase(), val = a[2] ?? a[3] ?? a[4] ?? "";
      if (key.startsWith("on")) { note("an event handler (" + key + ")"); continue; }
      if (!ALLOWED_ATTRS.has(key) && !key.startsWith("aria-")) continue;
      if (key === "href" && !safeLink(val)) { note("a link that is not http, https or mailto"); continue; }
      if (key === "src" && !safeImage(val)) { note("an image that is not an https link"); continue; }
      if (key === "style" && UNSAFE_STYLE.test(decode(val))) { note("an unsafe style"); continue; }
      if (key === "http-equiv" && !/^content-type$/i.test(val.trim())) { tagOk = false; break; }
      kept.push(val === "" && a[2] === undefined && a[3] === undefined && a[4] === undefined ? key : `${key}="${val.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}"`);
    }
    if (!tagOk) { note("a redirecting meta tag"); continue; }
    if (name === "a" && kept.some((k) => k.startsWith("target=")) && !kept.some((k) => k.startsWith("rel="))) kept.push('rel="noopener noreferrer"');
    out += `<${name}${kept.length ? " " + kept.join(" ") : ""}${/\/\s*$/.test(attrs) ? " /" : ""}>`;
  }
  const list = [...removed].map(([what, n]) => `Removed ${what}${n > 1 ? ` (${n} times)` : ""}.`);
  return { html: out, removed: list };
}

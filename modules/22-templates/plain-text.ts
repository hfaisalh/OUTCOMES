/**
 * plain-text.ts
 *
 * What it does: makes the plain-text version of a finished HTML email (DECISIONS 350), for mail programs that do not show HTML and for the preview's text view. Breaks become line breaks, a link keeps its address in brackets, and nothing is left of the tags or the styles.
 * Who calls it: the Templates page (the text view) and later the sender. Depends on: nothing. Pure.
 * Data flow: the merged HTML in; plain text out.
 *
 * Rules:
 * - Rule: the plain-text version is made from the HTML, never written separately, so the two can never disagree.
 * - Rule: more than one blank line in a row becomes one, and each line is trimmed.
 */

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string): string => s.replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10))).replace(/&([a-z]+);/gi, (m, n: string) => NAMED[n.toLowerCase()] ?? m);

export function toPlainText(html: string): string {
  const body = html.replace(/<head[\s\S]*?<\/head>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<title[\s\S]*?<\/title>/gi, "");
  const text = body
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, inner: string) => { const t = inner.replace(/<[^>]+>/g, "").trim(); const url = decode(href); return t === "" || t === url ? url : `${t} (${url})`; })
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|h[1-6]|table|ul|ol|blockquote|section|article)>/gi, "\n").replace(/<li\b[^>]*>/gi, "\n- ").replace(/<\/t[dh]>/gi, " ")
    .replace(/<[^>]+>/g, "");
  return decode(text).split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

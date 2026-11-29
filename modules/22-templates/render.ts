/**
 * render.ts
 *
 * What it does: merges one gift into a template (DECISIONS 350): each {{field}} becomes its value, and each section is kept or dropped by its condition. It is what the preview draws and what a send will use.
 * Who calls it: the Templates page (the preview) and later the outbox. Depends on: parse.ts. Pure.
 * Data flow: the words, the allowed names, the gift's values and the conditions that are true in; the finished text out.
 *
 * Rules:
 * - Rule: a value is escaped when it goes into HTML, so a name such as <b>x</b> shows as written and can never become markup.
 * - Rule: a field with no value is left empty, never shown as {{field}}. A section whose condition is false is dropped with everything inside it.
 * - Rule: a subject is plain text on one line: its values are never escaped as HTML, and line breaks in a value are removed so a value can never add a mail header.
 */

import { parseTemplate, type Known, type Node, type Problem } from "./parse.js";

export interface Gift { values: Record<string, string>; flags: Record<string, boolean> }

export const escapeHtml = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function draw(nodes: Node[], g: Gift, html: boolean): string {
  return nodes.map((n) => {
    if (n.t === "text") return n.s;
    if (n.t === "field") { const v = g.values[n.name] ?? ""; return html ? escapeHtml(v) : v.replace(/[\r\n]+/g, " "); }
    return (g.flags[n.cond] === true) !== n.negate ? draw(n.kids, g, html) : "";
  }).join("");
}

export function renderTemplate(src: string, known: Known, g: Gift, html = true): { text: string; problems: Problem[] } {
  const { nodes, problems } = parseTemplate(src, known);
  return { text: draw(nodes, g, html), problems };
}

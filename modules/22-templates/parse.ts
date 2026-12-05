/**
 * parse.ts
 *
 * What it does: reads the words of a template (DECISIONS 350) into a small tree and reports what is wrong with it. Only two things are understood: a field, {{supporter}}, and a section that is shown or hidden by a condition, {{#if behind}} ... {{/if}} or {{#unless behind}} ... {{/unless}}. There is no other logic.
 * Who calls it: render.ts (to merge a gift in), validate.ts (to check a template before it is saved) and the tests. Depends on: nothing. Pure.
 * Data flow: the text and the names that are allowed in; a tree of text, fields and sections, plus a list of problems out.
 *
 * Rules:
 * - Rule: a field or condition not in the catalogue is a problem, so a mistyped field is never sent as it is.
 * - Rule: every section must be closed by the matching close, and nothing may be closed that was not opened.
 * - Rule: a pair of braces that is not a field or a section is a problem, never quietly left in the text.
 * - Rule: the style block of an email is CSS, whose curly brackets are not fields. It is kept as it is and never read, so HTML pasted from an email tool, which is full of CSS, is not refused for it.
 */

export type Node = { t: "text"; s: string } | { t: "field"; name: string } | { t: "section"; negate: boolean; cond: string; kids: Node[] };
export interface Problem { kind: "unknown-field" | "unknown-condition" | "unclosed" | "stray-close" | "bad-braces"; text: string; name?: string }
export interface Known { fields: ReadonlySet<string>; conditions: ReadonlySet<string> }

const NAME = "[a-z][a-z0-9_.]*";
const OPEN = new RegExp(`^#(if|unless)\\s+(${NAME})$`);
const CLOSE = /^\/(if|unless)$/;
const FIELD = new RegExp(`^${NAME}$`);

export function parseTemplate(src: string, known: Known): { nodes: Node[]; problems: Problem[] } {
  const problems: Problem[] = [];
  const root: Node[] = [];
  const stack: { negate: boolean; cond: string; kids: Node[] }[] = [];
  const here = (): Node[] => stack[stack.length - 1]?.kids ?? root;
  const text = (s: string): void => {
    if (s === "") return;
    if (/\{\{|\}\}/.test(s)) problems.push({ kind: "bad-braces", text: "A pair of curly brackets does not make a field or a section. Write a field as {{supporter}}." });
    here().push({ t: "text", s });
  };
  let at = 0;
  for (const m of src.matchAll(/<style\b[\s\S]*?<\/style\s*>|\{\{([^{}]*)\}\}/gi)) {
    text(src.slice(at, m.index));
    at = (m.index ?? 0) + m[0].length;
    if (m[1] === undefined) { here().push({ t: "text", s: m[0] }); continue; } // a style block: CSS, not fields
    const inner = m[1].trim();
    const open = OPEN.exec(inner), close = CLOSE.exec(inner);
    if (open) {
      const cond = open[2] as string;
      if (!known.conditions.has(cond)) problems.push({ kind: "unknown-condition", name: cond, text: `{{${inner}}} uses a condition AMAL Platform does not know: ${cond}.` });
      stack.push({ negate: open[1] === "unless", cond, kids: [] });
    } else if (close) {
      const top = stack[stack.length - 1];
      if (!top || top.negate !== (close[1] === "unless")) problems.push({ kind: "stray-close", text: `{{/${close[1]}}} closes a section that was not opened.` });
      else { stack.pop(); here().push({ t: "section", negate: top.negate, cond: top.cond, kids: top.kids }); }
    } else if (FIELD.test(inner)) {
      if (!known.fields.has(inner)) problems.push({ kind: "unknown-field", name: inner, text: `{{${inner}}} is not a field AMAL Platform knows. Pick one from the list.` });
      here().push({ t: "field", name: inner });
    } else problems.push({ kind: "bad-braces", text: `{{${inner}}} is not a field or a section.` });
  }
  text(src.slice(at));
  // Rule: anything still open at the end was never closed. It is closed here so the tree is whole, and reported.
  while (stack.length > 0) {
    const top = stack.pop() as { negate: boolean; cond: string; kids: Node[] };
    problems.push({ kind: "unclosed", name: top.cond, text: `The section {{#${top.negate ? "unless" : "if"} ${top.cond}}} is never closed. Add {{/${top.negate ? "unless" : "if"}}}.` });
    here().push({ t: "section", negate: top.negate, cond: top.cond, kids: top.kids });
  }
  return { nodes: root, problems };
}

// The names a tree uses, for the checks ("does it carry the report link?").
export function fieldsUsed(nodes: Node[]): string[] {
  return nodes.flatMap((n) => (n.t === "field" ? [n.name] : n.t === "section" ? fieldsUsed(n.kids) : []));
}
export const hasSection = (nodes: Node[]): boolean => nodes.some((n) => n.t === "section");

/**
 * templates.ts
 *
 * What it does: the templates an organisation has (DECISIONS 350) and the requests that change them: save (add or change), remove, load the full set of starters, and reset one to its starter. Each template has a name, what it is for, a subject, the HTML and a version number that goes up on every change.
 * Who calls it: the server (modules/00-platform/outcomes/templates.ts), the demo (app/templates/templates-demo.ts) and the tests. Depends on: validate.ts, starters.ts and fields.ts. Pure: no database, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the saved Templates and a request in; the new Templates (or an error in plain words) out.
 *
 * Rules:
 * - Rule: a save is checked by validate.ts and refused on any error. What is kept is the cleaned HTML.
 * - Rule: a name is used once in an organisation (capitals ignored).
 * - Rule: the version goes up only when something changed, so saving again with no change leaves it alone.
 * - Rule: a template is made once and any workflow may use it later. Nothing here knows about a workflow, who it goes to or when it is sent: those belong to the sending rules (DECISIONS 350).
 */

import type { ReportField } from "./fields.js";
import { STARTERS, starterByKey } from "./starters/index.js";
import { validateTemplate, type Kind } from "./validate.js";

export interface Template { id: string; name: string; kind: Kind; subject: string; html: string; version: number; updatedAt: string; updatedBy: string; starter?: string }
export interface Templates { records: Template[]; counter: number }
export type Result = { value: Templates; id?: string; warnings: string[]; message: string } | { error: string };
export const MAX_TEMPLATES = 50;

export const emptyTemplates = (): Templates => ({ records: [], counter: 0 });
const idOf = (n: number): string => `TPL-${String(n).padStart(4, "0")}`;
const text = (b: Record<string, unknown>, k: string): string => (typeof b[k] === "string" ? (b[k] as string) : "");

export function applyTemplateAction(store: Templates, body: Record<string, unknown>, who: string, at: string, extras: ReportField[] = []): Result | null {
  const action = text(body, "action");
  const stamp = { updatedAt: at, updatedBy: who };
  if (action === "tpl-save") {
    const id = text(body, "id");
    const draft = { name: text(body, "name").trim(), kind: text(body, "kind"), subject: text(body, "subject").replace(/[\r\n]+/g, " ").trim(), html: text(body, "html") };
    const old = id === "" ? undefined : store.records.find((t) => t.id === id);
    if (id !== "" && !old) return { error: "That template is not there any more." };
    if (!old && store.records.length >= MAX_TEMPLATES) return { error: `An organisation can have ${MAX_TEMPLATES} templates at most.` };
    if (store.records.some((t) => t.id !== id && t.name.toLowerCase() === draft.name.toLowerCase())) return { error: "A template with that name already exists." };
    const checked = validateTemplate(draft, extras);
    const first = checked.messages.find((m) => m.level === "error");
    if (first) return { error: first.text };
    const warnings = checked.messages.map((m) => m.text);
    const next = { name: draft.name, kind: draft.kind as Kind, subject: draft.subject, html: checked.html };
    if (old) {
      if (old.name === next.name && old.kind === next.kind && old.subject === next.subject && old.html === next.html) return { value: store, id: old.id, warnings, message: "Nothing changed." };
      return { value: { ...store, records: store.records.map((t) => (t.id === old.id ? { ...t, ...next, version: t.version + 1, ...stamp } : t)) }, id: old.id, warnings, message: "Saved." };
    }
    const n = store.counter + 1;
    return { value: { records: [...store.records, { id: idOf(n), ...next, version: 1, ...stamp }], counter: n }, id: idOf(n), warnings, message: "Saved." };
  }
  if (action === "tpl-remove") {
    if (!store.records.some((t) => t.id === text(body, "id"))) return { error: "That template is not there any more." };
    return { value: { ...store, records: store.records.filter((t) => t.id !== text(body, "id")) }, warnings: [], message: "Removed." };
  }
  if (action === "tpl-starters") {
    let cur = store;
    const added: string[] = [];
    for (const s of STARTERS) {
      if (cur.records.some((t) => t.starter === s.key)) continue;
      const taken = cur.records.some((t) => t.name.toLowerCase() === s.name.toLowerCase());
      const n = cur.counter + 1;
      cur = { records: [...cur.records, { id: idOf(n), name: taken ? `${s.name} (starter)` : s.name, kind: s.kind, subject: s.subject, html: validateTemplate(s, extras).html, version: 1, ...stamp, starter: s.key }], counter: n };
      added.push(s.name);
    }
    return { value: cur, warnings: [], message: added.length === 0 ? "The starter templates are already there." : `Added ${added.join(", ")}.` };
  }
  if (action === "tpl-reset") {
    const old = store.records.find((t) => t.id === text(body, "id"));
    if (!old) return { error: "That template is not there any more." };
    const s = old.starter === undefined ? undefined : starterByKey(old.starter);
    if (!s) return { error: "Only a template made from a starter can be reset to it." };
    const html = validateTemplate(s, extras).html;
    return { value: { ...store, records: store.records.map((t) => (t.id === old.id ? { ...t, kind: s.kind, subject: s.subject, html, version: t.version + 1, ...stamp } : t)) }, id: old.id, warnings: [], message: "Reset to the starter." };
  }
  return null;
}

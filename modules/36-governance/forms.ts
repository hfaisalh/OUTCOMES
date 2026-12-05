/**
 * forms.ts
 *
 * What it does: the one shape every Governance form has (DECISIONS 515): sections of named fields, and lists of rows. A form is described as data (its template), so the standing profile, a due diligence file, a board mandate and a call for proposal are all filled, checked and shown by the same code, and a field can be called from one form into another by its name.
 * Who calls it: every other file in this module, the server (through actions.ts) and the screens (app/governance/form-html.ts draws a form from its template). Depends on: nothing. Pure: no database, no screen, so it can be ported.
 * Data flow: a template and what a person typed in; clean values, or the reason they are refused, out.
 *
 * Rules:
 * - Rule: every value is kept as text. A date is YYYY-MM-DD, a number is digits with an optional decimal point, yes or no is "yes" or "no", a link is an https address.
 * - Rule: a field the template does not name is dropped, so a request cannot add one.
 * - Rule (DECISIONS 516): each field says which tier of due diligence it belongs to, so the same form gives a public pack and a full pack.
 * - Rule: a required field is only demanded when a form is sent on (confirmed, sent for signature, issued), never while it is a draft, so work can be saved half done.
 */

// --- Types ---
export type FieldKind = "text" | "long" | "date" | "number" | "percent" | "choice" | "yesno" | "email" | "link";
// tier (DECISIONS 516): 1 is public, shared with a proposal. 2 is shared only after an MoU is signed. A field with no tier is 2, so nothing is public by accident.
export type Tier = 1 | 2;
export interface Field { id: string; label: string; kind: FieldKind; options?: readonly string[]; hint?: string; required?: boolean; tier?: Tier }
export interface ListDef { id: string; title: string; about?: string; columns: readonly Field[]; max: number; addLabel: string }
export interface Section { id: string; title: string; about?: string; fields: readonly Field[]; lists?: readonly ListDef[] }
export type Template = readonly Section[];
export type Row = Record<string, string>;
export interface FormData { values: Record<string, string>; rows: Record<string, Row[]> }

export const emptyForm = (): FormData => ({ values: {}, rows: {} });
export const fieldsOf = (t: Template): Field[] => t.flatMap((s) => [...s.fields]);
export const listsOf = (t: Template): ListDef[] => t.flatMap((s) => [...(s.lists ?? [])]);

// --- Cleaning one value ---
const MAX = { text: 200, long: 4000, email: 200 };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER = /^\d{1,12}(\.\d{1,4})?$/;
const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

/** One value as it will be kept, or the reason it is refused. An empty value is always allowed here. */
export function cleanValue(f: Field, raw: unknown): { value: string } | { error: string } {
  const v = typeof raw === "string" ? raw.trim() : typeof raw === "number" && Number.isFinite(raw) ? String(raw) : "";
  if (v === "") return { value: "" };
  if (f.kind === "date") return DATE.test(v) && !Number.isNaN(Date.parse(v)) ? { value: v } : { error: `${f.label}: choose a date.` };
  if (f.kind === "number" || f.kind === "percent") {
    const n = v.replace(/,/g, "");
    if (!NUMBER.test(n)) return { error: `${f.label}: type a number.` };
    if (f.kind === "percent" && Number(n) > 100) return { error: `${f.label}: a share cannot be more than 100.` };
    return { value: n };
  }
  if (f.kind === "yesno") return v === "yes" || v === "no" ? { value: v } : { error: `${f.label}: choose yes or no.` };
  if (f.kind === "choice") return (f.options ?? []).includes(v) ? { value: v } : { error: `${f.label}: choose one of the listed answers.` };
  // Rule (DECISIONS 518): a link is an https address with no spaces. Nothing else is kept as a link, so it can be opened safely.
  if (f.kind === "link") return /^https:\/\/[^\s"'<>]{4,490}$/i.test(v) ? { value: v } : { error: `${f.label}: a link must start with https:// and hold no spaces.` };
  if (f.kind === "email") return EMAIL.test(v) ? { value: v.slice(0, MAX.email) } : { error: `${f.label}: that does not look like an email address.` };
  return { value: v.slice(0, f.kind === "long" ? MAX.long : MAX.text) };
}

// --- Cleaning a whole form ---
/** What a person sent, kept to the fields and lists of the template. Fields not sent keep what they held. */
export function cleanForm(t: Template, was: FormData, sent: unknown): { value: FormData } | { error: string } {
  const body = (sent ?? {}) as { values?: Record<string, unknown>; rows?: Record<string, unknown> };
  const values = { ...was.values };
  for (const f of fieldsOf(t)) {
    if (!body.values || !(f.id in body.values)) continue;
    const r = cleanValue(f, body.values[f.id]);
    if ("error" in r) return r;
    if (r.value === "") delete values[f.id]; else values[f.id] = r.value;
  }
  const rows = { ...was.rows };
  for (const l of listsOf(t)) {
    const got = body.rows?.[l.id];
    if (!Array.isArray(got)) continue;
    const out: Row[] = [];
    for (const item of got.slice(0, l.max)) {
      const row: Row = {};
      for (const c of l.columns) {
        const r = cleanValue(c, (item as Record<string, unknown> | null)?.[c.id]);
        if ("error" in r) return { error: `${l.title}: ${r.error}` };
        if (r.value !== "") row[c.id] = r.value;
      }
      if (Object.keys(row).length > 0) out.push(row); // a row left empty is not kept
    }
    rows[l.id] = out;
  }
  return { value: { values, rows } };
}

// --- What is still missing before a form may be sent on ---
export function missingOf(t: Template, d: FormData): string[] {
  const out = fieldsOf(t).filter((f) => f.required && (d.values[f.id] ?? "") === "").map((f) => f.label);
  for (const l of listsOf(t)) {
    const need = l.columns.filter((c) => c.required);
    if (need.length === 0) continue;
    const rows = d.rows[l.id] ?? [];
    if (rows.length === 0) out.push(`${l.title} (at least one)`);
    else if (rows.some((r) => need.some((c) => (r[c.id] ?? "") === ""))) out.push(`${l.title} (a line is not complete)`);
  }
  return out;
}

// How much of a template is filled, as a whole percent, counting every field and one for each list.
export function filledShare(t: Template, d: FormData): number {
  const f = fieldsOf(t), l = listsOf(t);
  const total = f.length + l.length;
  if (total === 0) return 100;
  const done = f.filter((x) => (d.values[x.id] ?? "") !== "").length + l.filter((x) => (d.rows[x.id] ?? []).length > 0).length;
  return Math.round((done / total) * 100);
}

// --- A template cut down to what one tier may see ---
// Rule (DECISIONS 516): the public pack holds only the fields and list columns marked tier 1. The full pack holds everything. A section or a list left with nothing is dropped.
export const tierOf = (f: Field): Tier => f.tier ?? 2;
export function forTier(t: Template, tier: Tier): Template {
  if (tier === 2) return t;
  return t.map((s) => ({ ...s, fields: s.fields.filter((f) => tierOf(f) === 1), lists: (s.lists ?? []).map((l) => ({ ...l, columns: l.columns.filter((c) => tierOf(c) === 1) })).filter((l) => l.columns.length > 0) }))
    .filter((s) => s.fields.length > 0 || (s.lists ?? []).length > 0);
}

// --- Small helpers the other files share ---
export const num = (d: FormData, id: string): number => { const n = Number(d.values[id] ?? ""); return Number.isFinite(n) ? n : 0; };
export const text = (d: FormData, id: string): string => d.values[id] ?? "";
export const addDaysTo = (day: string, days: number): string => { const t = new Date(`${day.slice(0, 10)}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + days); return Number.isNaN(t.getTime()) ? "" : t.toISOString().slice(0, 10); };
export const addMonthsTo = (day: string, months: number): string => { const t = new Date(`${day.slice(0, 10)}T00:00:00Z`); t.setUTCMonth(t.getUTCMonth() + months); return Number.isNaN(t.getTime()) ? "" : t.toISOString().slice(0, 10); };

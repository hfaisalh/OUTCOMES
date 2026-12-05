/**
 * form-html.ts
 *
 * What it does: draws any Governance form from its template (DECISIONS 515): fields by their kind, lists as small tables with a row to add, and the "held" items (a document or a policy: held, its date, valid until) as one line each. It also reads a drawn form back from the page.
 * Who calls it: every Governance page and window; governance-events.ts reads the form before a request. Depends on: the form templates (modules/36-governance/forms.ts) and esc from app/shared/pages.ts. The drawing is pure: a template and its values in, HTML out.
 * Data flow: Template + FormData -> HTML with data-gf on each field, data-gl on each list and data-gc on each cell -> readForm(root) -> { values, rows } as the server expects.
 *
 * Rules:
 * - Rule: every field has a visible label tied to it. A required field carries the shared red star (DECISIONS 538), and its control says it is required to a screen reader.
 * - Rule: a form that is frozen (a sent mandate, an issued call) is drawn read only, as text, so nobody types into something that will not save.
 * - Rule: a list always ends with one empty line, so adding needs no extra press; an empty line is not saved.
 */

import type { Field, FormData, ListDef, Row, Section } from "../../modules/36-governance/forms";
import { shortDate } from "../shared/dates";
import { esc } from "../shared/pages";
import { reqMark } from "../shared/required-mark";

const YESNO: Record<string, string> = { yes: "Yes", no: "No" };
const shownValue = (f: Field, v: string): string => (v === "" ? "" : f.kind === "date" ? shortDate(v) : f.kind === "yesno" ? YESNO[v] ?? v : f.kind === "percent" ? `${v}%` : f.kind === "number" ? Number(v).toLocaleString("en-GB") : v);

// A value shown read only. A link opens in a new tab; it was checked to be https when it was saved.
const readValue = (f: Field, v: string): string => (f.kind === "link" && /^https:\/\//i.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">Open the original</a>` : esc(shownValue(f, v)));

// --- One control ---
function control(f: Field, v: string, attr: string, id: string): string {
  const base = `id="${id}" ${attr}`;
  if (f.kind === "long") return `<textarea ${base} rows="3">${esc(v)}</textarea>`;
  if (f.kind === "yesno") return `<select ${base}><option value=""></option>${["yes", "no"].map((o) => `<option value="${o}"${v === o ? " selected" : ""}>${YESNO[o]}</option>`).join("")}</select>`;
  if (f.kind === "choice") return `<select ${base}><option value=""></option>${(f.options ?? []).map((o) => `<option value="${esc(o)}"${v === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  const type = f.kind === "date" ? "date" : f.kind === "email" ? "email" : f.kind === "link" ? "url" : "text";
  return `<input ${base} type="${type}" value="${esc(v)}"${f.kind === "number" || f.kind === "percent" ? ' inputmode="decimal"' : ""} autocomplete="off">`;
}

// Rule (DECISIONS 516): a field that is not public says so beside its label, so a person knows what leaves with a proposal and what waits for an MoU. Shown only where the template uses tiers.
let showTiers = false;
export const withTiers = <T>(on: boolean, draw: () => T): T => { const was = showTiers; showTiers = on; try { return draw(); } finally { showTiers = was; } };
const tierTag = (f: Field): string => (showTiers && (f.tier ?? 2) === 2 ? ' <span class="gv-tier" title="Shared only after an MoU is signed">after MoU</span>' : "");

// Rule (DECISIONS 521): where a form's documents can be uploaded, each line gets a File cell: the version filed with a way to open it, and a button to upload (or to upload the next version). Where the store is not ready the button is off and says why.
let uploads: { ready: boolean; why: string } | null = null;
export const withUploads = <T>(ctx: { ready: boolean; why: string } | null, draw: () => T): T => { const was = uploads; uploads = ctx; try { return draw(); } finally { uploads = was; } };
function fileCell(h: Field, d: FormData): string {
  const ver = d.values[`${h.id}.ver`] ?? "", link = d.values[`${h.id}.link`] ?? "", filed = (d.values[`${h.id}.file`] ?? "") !== "";
  const off = uploads?.ready ? "" : ` disabled title="${esc(uploads?.why ?? "")}"`;
  return `<td class="gv-file">${filed && /^https:\/\//i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Version ${esc(ver || "1")}</a> ` : ""}<button type="button" data-gov="upload" data-field="${esc(h.id)}"${off} aria-label="${esc(`${filed ? "Upload a new version of" : "Upload"} ${h.label}`)}">${filed ? "New version" : "Upload"}</button></td>`;
}

// --- One field with its label ---
export function fieldHtml(f: Field, v: string, key: string, frozen: boolean): string {
  const id = `gf-${key}-${f.id.replace(/[^a-z0-9]/gi, "_")}`;
  const need = `${reqMark(f.required)}${tierTag(f)}`;
  const wide = f.kind === "long" || f.label.length > 46 ? " wide" : "";
  if (frozen && v === "" && !f.required) return ""; // read only: an optional field left empty is not shown, so the page is not a wall of "not given"
  if (frozen) return `<div class="gv-field${wide}"><span class="gv-label">${esc(f.label)}</span><div class="gv-read">${v === "" ? '<span class="muted">not given</span>' : readValue(f, v)}</div></div>`;
  return `<div class="gv-field${wide}"><label class="gv-label" for="${id}">${esc(f.label)}${need}</label>${control(f, v, `data-gf="${esc(f.id)}"${f.required ? ' aria-required="true"' : ""}`, id)}${f.hint ? `<span class="muted gv-hint">${esc(f.hint)}</span>` : ""}</div>`;
}

// --- A list: a small table, with one empty line to add into ---
function rowHtml(l: ListDef, r: Row, key: string, n: number): string {
  return `<tr data-gr>${l.columns.map((c) => `<td data-l="${esc(c.label)}">${control(c, r[c.id] ?? "", `data-gc="${esc(c.id)}" aria-label="${esc(`${c.label}, line ${n + 1}`)}"`, `gl-${key}-${l.id}-${n}-${c.id}`)}</td>`).join("")}<td class="acts"><button type="button" class="linkish" data-gov="row-del" aria-label="Remove line ${n + 1}">Remove</button></td></tr>`;
}
export function listHtml(l: ListDef, rows: Row[], key: string, frozen: boolean): string {
  const head = `<div class="gv-list-title">${esc(l.title)}</div>${l.about ? `<p class="muted">${esc(l.about)}</p>` : ""}`;
  if (frozen) return `<div class="gv-list">${head}${rows.length === 0 ? '<p class="muted">None.</p>' : `<div class="tablewrap"><table class="gridlines" data-form><thead><tr>${l.columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${l.columns.map((c) => `<td>${esc(shownValue(c, r[c.id] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}</div>`;
  const all = rows.length < l.max ? [...rows, {}] : rows;
  return `<div class="gv-list">${head}<div class="tablewrap"><table class="gv-rows" data-form data-gl="${esc(l.id)}" data-max="${l.max}"><thead><tr>${l.columns.map((c) => `<th>${esc(c.label)}${reqMark(c.required)}${tierTag(c)}</th>`).join("")}<th><span class="sr-only">Remove</span></th></tr></thead><tbody>${all.map((r, n) => rowHtml(l, r, key, n)).join("")}</tbody></table></div>
    <button type="button" data-gov="row-add">${esc(l.addLabel)}</button></div>`;
}

// --- Held items: a document or a policy on one line (held, its date, valid until) ---
function heldHtml(s: Section, d: FormData, key: string, frozen: boolean): string | null {
  const held = s.fields.filter((f) => f.kind === "yesno" && /^(doc|pol)\.[a-z]+$/.test(f.id));
  if (held.length === 0) return null;
  const by = new Map(s.fields.map((f) => [f.id, f]));
  const cell = (f: Field | undefined, n: number): string => (!f ? "<td></td>" : frozen ? `<td>${(d.values[f.id] ?? "") === "" ? "" : readValue(f, d.values[f.id] ?? "")}</td>` : `<td>${control(f, d.values[f.id] ?? "", `data-gf="${esc(f.id)}" aria-label="${esc(`${f.label}, ${held[n]?.label ?? ""}`)}"`, `gf-${key}-${f.id.replace(/[^a-z0-9]/gi, "_")}`)}</td>`);
  // The columns a group has: whichever of status, date, valid until, issuer and link its fields carry, in that order. A column not in the template (a link in the public pack) is not drawn.
  const COLS: [string, (dateWord: string) => string][] = [[".status", () => "Status"], [".date", (w) => w], [".until", () => "Valid until"], [".ref", () => "Issued by, and number"], [".link", () => "Kept at (link)"]];
  const group = (prefix: string, title: string, dateWord: string): string => {
    const mine = held.filter((h) => h.id.startsWith(prefix));
    if (mine.length === 0) return "";
    const up = uploads !== null && !frozen;
    // With the store ready, the link is filled by the upload, so it is not typed.
    const cols = COLS.filter(([suffix]) => mine.some((h) => by.has(`${h.id}${suffix}`)) && !(suffix === ".link" && up && uploads?.ready));
    return `<div class="tablewrap"><table class="gv-held gridlines" data-form><thead><tr><th>${title}</th><th>Held</th>${cols.map(([, word]) => `<th>${word(dateWord)}</th>`).join("")}${up ? "<th>File</th>" : ""}</tr></thead><tbody>${mine.map((h) => { const n = held.indexOf(h); return `<tr><th scope="row">${esc(h.label)}${reqMark(h.required && !frozen)}</th>${cell(h, n)}${cols.map(([suffix]) => cell(by.get(`${h.id}${suffix}`), n)).join("")}${up ? fileCell(h, d) : ""}</tr>`; }).join("")}</tbody></table></div>`;
  };
  return `${group("doc.", "Document", "Dated")}${group("pol.", "Policy", "Last reviewed")}`;
}

// --- A whole section ---
export function sectionHtml(s: Section, d: FormData, key: string, frozen = false): string {
  const heldPart = heldHtml(s, d, key, frozen);
  const rest = heldPart === null ? s.fields : s.fields.filter((f) => !/^(doc|pol)\./.test(f.id));
  const grid = rest.length ? `<div class="gv-grid">${rest.map((f) => fieldHtml(f, d.values[f.id] ?? "", key, frozen)).join("")}</div>` : "";
  return `${s.about ? `<p class="muted gv-about">${esc(s.about)}</p>` : ""}${heldPart === null ? "" : `${grid}${heldPart}`}${heldPart === null ? grid : ""}${(s.lists ?? []).map((l) => listHtml(l, d.rows[l.id] ?? [], key, frozen)).join("")}`;
}

// --- Reading a drawn form back from the page ---
export function readForm(root: ParentNode): FormData {
  const values: Record<string, string> = {};
  root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("[data-gf]").forEach((el) => { values[el.dataset["gf"] ?? ""] = el.value.trim(); });
  const rows: Record<string, Row[]> = {};
  root.querySelectorAll<HTMLElement>("[data-gl]").forEach((table) => {
    rows[table.dataset["gl"] ?? ""] = [...table.querySelectorAll<HTMLElement>("tr[data-gr]")].map((tr) => {
      const row: Row = {};
      tr.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-gc]").forEach((el) => { const v = el.value.trim(); if (v !== "") row[el.dataset["gc"] ?? ""] = v; });
      return row;
    }).filter((r) => Object.keys(r).length > 0);
  });
  return { values, rows };
}

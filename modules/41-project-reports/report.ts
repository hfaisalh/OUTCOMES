/**
 * report.ts
 *
 * What it does: the shape every project report shares (DECISIONS 532): a title, and sections of facts, tables and lines. Turns a report into plain text for copying, and holds the small helpers the two reports use (a day in DD/MM/YY, a month's first and last day, money by currency).
 * Who calls it: period-report.ts, completion-report.ts, the Reports tab (app/projects/reports-tab.ts) and the tests. Depends on: the diary and distribution shapes only. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a report is built from what is already recorded. Nothing is typed into a report except the actual cost of a completion report.
 * - Rule: a section with nothing to say still appears and says so, so a reader knows it was looked at.
 * - Rule: no beneficiary is named in a report. Diary updates are shown as typed, so the diary's own rule (no personal details) carries into the report.
 */

import type { DiaryEntry } from "../38-diary/diary.js";
import type { DistributionEvent } from "../40-distributions/distributions.js";

// --- The shape of a report ---
export interface ReportTable { head: string[]; rows: string[][]; numeric: number[] } // numeric: the columns that hold numbers, counted from 0
export interface ReportSection { heading: string; facts?: [string, string][]; tables?: ReportTable[]; lines?: string[]; none?: string }
export interface Report { kind: "period" | "completion"; title: string; subtitle: string; sections: ReportSection[] }

// --- What both reports are built from ---
export interface ReportWork { key: string; itemName: string; quantity: number; paidDate: string; excluded: boolean; delivered: boolean; complete: boolean; lineTotal: number; currency: string }
export interface ReportOrder { id: string; name: string; sourceName: string; day: string; value: number; currency: string } // an approved Source order of the project, and the day it was approved
export interface ReportInput {
  orgName: string;
  project: { name: string; place?: string; lead?: string; start?: string; plannedEnd?: string; actualEnd?: string };
  paidBy: string; // "Gifts", "Funder", "Source", a mix, or "" when it has no work yet
  today: string;
  work: ReportWork[];
  events: DistributionEvent[];
  entries: DiaryEntry[];
  orders: ReportOrder[];
  evidence?: { in: string[]; owed: string[]; na: string[]; words: string }; // the evidence checklist, when the organisation keeps one (DECISIONS 534)
}

// --- Helpers ---
export const day = (iso: string): string => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "");
export const num = (n: number): string => n.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const money = (n: number, currency: string): string => `${currency ? `${currency} ` : ""}${num(Math.round(n * 100) / 100)}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const isMonth = (m: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
// The first and last day of a YYYY-MM month, and its name in words.
export function monthSpan(m: string): { from: string; to: string; label: string } {
  const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7)), last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { from: `${m}-01`, to: `${m}-${String(last).padStart(2, "0")}`, label: `${MONTHS[mo - 1] ?? ""} ${y}` };
}
// Amounts added up by currency, never across currencies.
export function byCurrency(amounts: { value: number; currency: string }[]): { currency: string; value: number }[] {
  const m = new Map<string, number>();
  for (const a of amounts) if (a.value !== 0) m.set(a.currency, (m.get(a.currency) ?? 0) + a.value);
  return [...m].map(([currency, value]) => ({ currency, value: Math.round(value * 100) / 100 })).sort((a, b) => a.currency.localeCompare(b.currency));
}
export const moneyWords = (list: { currency: string; value: number }[]): string => list.map((x) => money(x.value, x.currency)).join(" and ");

// --- A report as plain text, for copying into an email or a document ---
export function reportText(r: Report): string {
  const out: string[] = [r.title, r.subtitle, ""];
  for (const s of r.sections) {
    out.push(s.heading.toUpperCase());
    for (const [k, v] of s.facts ?? []) out.push(`${k}: ${v}`);
    for (const t of s.tables ?? []) { out.push(t.head.join(" | ")); for (const row of t.rows) out.push(row.join(" | ")); }
    for (const l of s.lines ?? []) out.push(`- ${l}`);
    if (s.none) out.push(s.none);
    out.push("");
  }
  return out.join("\n").trimEnd();
}

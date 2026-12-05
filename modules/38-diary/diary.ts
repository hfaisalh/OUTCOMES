/**
 * diary.ts
 *
 * What it does: the updates diary of a project (DECISIONS 530): dated notes, newest first, each with an optional link and an optional "blocked, waiting for". From the open blocks it makes the "waiting for" list.
 * Who calls it: the server (modules/00-platform/outcomes/diary.ts) for every dry- action, and the app (app/projects/diary-tab.ts, waiting-card.ts) to draw. Depends on: standing.ts for days. Pure functions: no database, no screen.
 * Data flow: a diary and a request -> a new diary and a message, or a refusal in words.
 *
 * Rules:
 * - Rule: an entry is about one day, which may be earlier than the day it is typed (a field message is often entered later). It is never in the future.
 * - Rule: the words are kept as typed, in any language. Nothing is translated or tidied.
 * - Rule: a link is an https address. It is shown as a link and never fetched.
 * - Rule: a block says who is waited for. It stays open until a person clears it, and the day it was cleared is kept, so the wait can be measured.
 * - Rule: removing an entry takes a record away, so it needs the Delete level (the server checks, by the word "remove" in the action). Ending a wait is an ordinary edit, so its action is dry-done.
 * - Rule: no beneficiary's personal details belong in a diary. The page says so; the rule cannot be checked by a machine.
 */

import { daysBetween, isDay } from "./standing.js";

export interface DiaryEntry {
  id: string;
  projectId: string;
  date: string; // the day the entry is about, YYYY-MM-DD
  text: string;
  link?: string;
  waitingFor?: string; // set when the work is blocked: who or what is waited for
  clearedAt?: string; // the day the block was cleared
  clearedBy?: string;
  by: string; // who typed it
  at: string; // when it was typed
}
export interface Diary { entries: DiaryEntry[]; counter: number }
export const emptyDiary = (): Diary => ({ entries: [], counter: 0 });
export type Done = { value: Diary; message: string } | { error: string };

const clean = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const LINK = /^https:\/\/[^\s<>"']{4,500}$/;

export function applyDiaryAction(d: Diary, b: Record<string, unknown>, by: string, at: string, projectIds: ReadonlySet<string>): Done | null {
  const action = b["action"], today = at.slice(0, 10);
  if (action === "dry-add") {
    const projectId = clean(b["projectId"], 100), text = clean(b["text"], 2000), link = clean(b["link"], 500), waitingFor = clean(b["waitingFor"], 120);
    const date = clean(b["date"], 10) || today;
    if (!projectIds.has(projectId)) return { error: "That project was not found." };
    if (text === "") return { error: "Say what happened, in a few words." };
    if (!isDay(date)) return { error: "Give the date as a day." };
    if (date > today) return { error: "An update cannot be dated in the future." };
    if (link !== "" && !LINK.test(link)) return { error: "A link starts with https:// and has no spaces." };
    const entry: DiaryEntry = { id: `U-${String(d.counter + 1).padStart(5, "0")}`, projectId, date, text, ...(link ? { link } : {}), ...(waitingFor ? { waitingFor } : {}), by, at };
    return { value: { entries: [...d.entries, entry], counter: d.counter + 1 }, message: waitingFor ? `Update added. Marked as waiting for ${waitingFor}.` : "Update added." };
  }
  if (action === "dry-done" || action === "dry-remove") {
    const e = d.entries.find((x) => x.id === b["id"]);
    if (!e) return { error: "That update was not found." };
    if (action === "dry-remove") return { value: { ...d, entries: d.entries.filter((x) => x.id !== e.id) }, message: "Update removed." };
    if (!e.waitingFor) return { error: "That update is not waiting for anyone." };
    if (e.clearedAt) return { error: "That wait was already cleared." };
    return { value: { ...d, entries: d.entries.map((x) => (x.id === e.id ? { ...x, clearedAt: today, clearedBy: by } : x)) }, message: `No longer waiting for ${e.waitingFor}.` };
  }
  return null;
}

// A project's entries, newest day first; on the same day the one typed last comes first.
export const entriesOf = (d: Diary, projectId: string): DiaryEntry[] => d.entries.filter((e) => e.projectId === projectId).sort((x, y) => y.date.localeCompare(x.date) || y.at.localeCompare(x.at));
export const latestOf = (d: Diary, projectId: string): DiaryEntry | undefined => entriesOf(d, projectId)[0];
export const isOpenBlock = (e: DiaryEntry): boolean => !!e.waitingFor && !e.clearedAt;

// The "waiting for" list: every open block, longest wait first, with the days waited so far.
export interface Waiting { entry: DiaryEntry; days: number }
export const waitingList = (d: Diary, today: string): Waiting[] => d.entries.filter(isOpenBlock).map((entry) => ({ entry, days: Math.max(0, daysBetween(entry.date, today)) })).sort((x, y) => y.days - x.days || x.entry.id.localeCompare(y.entry.id));
// The same list added up by who is waited for, most items first: who holds up the most work.
export const waitingByWhom = (list: Waiting[]): { who: string; items: number; longest: number }[] => {
  const m = new Map<string, { who: string; items: number; longest: number }>();
  for (const w of list) { const key = (w.entry.waitingFor ?? "").toLowerCase(); const g = m.get(key) ?? { who: w.entry.waitingFor ?? "", items: 0, longest: 0 }; g.items++; g.longest = Math.max(g.longest, w.days); m.set(key, g); }
  return [...m.values()].sort((x, y) => y.items - x.items || y.longest - x.longest);
};
// A project's entries are dropped with the project.
export const withoutProject = (d: Diary, projectId: string): Diary => ({ ...d, entries: d.entries.filter((e) => e.projectId !== projectId) });

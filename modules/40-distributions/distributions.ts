/**
 * distributions.ts
 *
 * What it does: the distribution record of a project (DECISIONS 532): one event at one place on one day, with who led it, how many people or households it reached, and how many of each thing were given (packs, meals, patients seen). Adds the events up by item, by place and for a period.
 * Who calls it: the server (modules/00-platform/outcomes/distributions.ts) for every dst- action, the app (app/projects/distributions-tab.ts) to draw, and the project reports (modules/41-project-reports). Depends on: nothing. Pure functions: no database, no screen.
 * Data flow: the saved events and a request -> the new events and a message, or a refusal in words.
 *
 * Rules:
 * - Rule: an event is about one day, which may be earlier than the day it is typed (field counts are often entered later). It is never in the future.
 * - Rule: counts only. No beneficiary is named here: a person belongs in the Beneficiary register, with its own access rules.
 * - Rule: an event says at least one thing that was counted: people reached, or one item with a number.
 * - Rule: the same thing typed with other capitals or spaces is one item when added up ("Food packs" and "food  packs").
 * - Rule: removing an event takes a record away, so it needs the Delete level (the server checks, by the word "remove" in the action).
 */

export type ReachedKind = "people" | "households";
export interface Count { what: string; number: number }
export interface DistributionEvent {
  id: string; // D-00001, never reused
  projectId: string;
  date: string; // the day of the distribution, YYYY-MM-DD
  place: string;
  lead: string; // who led it, "" when not said
  reached: number; // people or households reached, 0 when not counted
  reachedKind: ReachedKind;
  counts: Count[]; // what was given, and how many
  link?: string; // where the photos and records are, an https address
  note?: string;
  by: string; // who typed it
  at: string;
}
export interface Distributions { events: DistributionEvent[]; counter: number }
export const emptyDistributions = (): Distributions => ({ events: [], counter: 0 });
export type Done = { value: Distributions; message: string } | { error: string };

const clean = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const LINK = /^https:\/\/[^\s<>"']{4,500}$/;
const whole = (v: unknown): number => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN);
export const MAX_COUNTS = 12;

// Reads the things counted from a request: rows with no name and no number are skipped; a half-filled row is refused.
function readCounts(raw: unknown): Count[] | string {
  const out: Count[] = [];
  for (const r of Array.isArray(raw) ? raw.slice(0, 50) : []) {
    const row = (r ?? {}) as Record<string, unknown>, what = clean(row["what"], 60), typed = row["number"] === "" || row["number"] === undefined || row["number"] === null;
    if (what === "" && typed) continue;
    const n = whole(row["number"]);
    if (what === "") return "Say what was counted beside each number.";
    if (!Number.isInteger(n) || n < 1 || n > 10000000) return `Give how many ${what} as a whole number, 1 or more.`;
    if (out.some((c) => c.what.toLowerCase() === what.toLowerCase())) return `${what} is counted twice. Put it on one line.`;
    out.push({ what, number: n });
  }
  return out.length > MAX_COUNTS ? `An event counts up to ${MAX_COUNTS} things.` : out;
}

export function applyDistributionAction(d: Distributions, b: Record<string, unknown>, by: string, at: string, projectIds: ReadonlySet<string>): Done | null {
  const action = b["action"], today = at.slice(0, 10);
  if (action === "dst-add") {
    const projectId = clean(b["projectId"], 120), place = clean(b["place"], 120), lead = clean(b["lead"], 120), link = clean(b["link"], 500), note = clean(b["note"], 500);
    const date = clean(b["date"], 10) || today;
    if (!projectIds.has(projectId)) return { error: "That project was not found." };
    if (!isDay(date)) return { error: "Give the date as a day." };
    if (date > today) return { error: "A distribution cannot be dated in the future." };
    if (place === "") return { error: "Say where it was." };
    const typedReached = b["reached"] === "" || b["reached"] === undefined || b["reached"] === null, reached = typedReached ? 0 : whole(b["reached"]);
    if (!Number.isInteger(reached) || reached < 0 || reached > 10000000) return { error: "Give how many were reached as a whole number." };
    const counts = readCounts(b["counts"]);
    if (typeof counts === "string") return { error: counts };
    if (reached === 0 && counts.length === 0) return { error: "Count at least one thing: how many were reached, or how many of something were given." };
    if (link !== "" && !LINK.test(link)) return { error: "A link starts with https:// and has no spaces." };
    const event: DistributionEvent = { id: `D-${String(d.counter + 1).padStart(5, "0")}`, projectId, date, place, lead, reached, reachedKind: b["reachedKind"] === "households" ? "households" : "people", counts, ...(link ? { link } : {}), ...(note ? { note } : {}), by, at };
    return { value: { events: [...d.events, event], counter: d.counter + 1 }, message: `Distribution at ${place} recorded.` };
  }
  if (action === "dst-remove") {
    const e = d.events.find((x) => x.id === b["id"]);
    if (!e) return { error: "That distribution was not found." };
    return { value: { ...d, events: d.events.filter((x) => x.id !== e.id) }, message: "Distribution removed." };
  }
  return null;
}

// --- Reading ---
// A project's events, newest day first; on the same day the one typed last comes first.
export const eventsOf = (d: Distributions, projectId: string): DistributionEvent[] => d.events.filter((e) => e.projectId === projectId).sort((x, y) => y.date.localeCompare(x.date) || y.at.localeCompare(x.at));
// The events of a period, both days included. An empty end means no limit on that side.
export const inPeriod = (events: DistributionEvent[], from: string, to: string): DistributionEvent[] => events.filter((e) => (from === "" || e.date >= from) && (to === "" || e.date <= to));

// --- Adding up ---
export interface PlaceTotal { place: string; events: number; people: number; households: number }
export interface Totals { events: number; places: number; people: number; households: number; byItem: Count[]; byPlace: PlaceTotal[] }
export function totalsOf(events: DistributionEvent[]): Totals {
  const items = new Map<string, Count>(), places = new Map<string, PlaceTotal>();
  let people = 0, households = 0;
  for (const e of events) {
    if (e.reachedKind === "households") households += e.reached; else people += e.reached;
    for (const c of e.counts) { const k = c.what.toLowerCase(), was = items.get(k); items.set(k, was ? { ...was, number: was.number + c.number } : { ...c }); }
    const pk = e.place.toLowerCase(), p = places.get(pk) ?? { place: e.place, events: 0, people: 0, households: 0 };
    places.set(pk, { ...p, events: p.events + 1, people: p.people + (e.reachedKind === "people" ? e.reached : 0), households: p.households + (e.reachedKind === "households" ? e.reached : 0) });
  }
  return {
    events: events.length, places: places.size, people, households,
    byItem: [...items.values()].sort((a, b) => b.number - a.number || a.what.localeCompare(b.what)),
    byPlace: [...places.values()].sort((a, b) => b.events - a.events || a.place.localeCompare(b.place)),
  };
}
// "1,200 people and 300 households", or "" when nobody was counted.
export const reachedWords = (t: { people: number; households: number }): string => [t.people ? `${t.people.toLocaleString("en-GB")} ${t.people === 1 ? "person" : "people"}` : "", t.households ? `${t.households.toLocaleString("en-GB")} household${t.households === 1 ? "" : "s"}` : ""].filter((x) => x !== "").join(" and ");

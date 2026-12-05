/**
 * standing.ts
 *
 * What it does: says how a project stands against its own dates, in the words a projects team already uses (DECISIONS 530): In progress, Running late, Completed on time, Completed late, or No dates.
 * Who calls it: the Projects page and the project window (app/projects), and diary.ts for the waiting list. Depends on: nothing. Pure functions: no database, no screen.
 * Data flow: a project's start, planned end and finished dates, and today -> one standing with its words and the days late.
 *
 * Rules:
 * - Rule: a project is late the day after its planned end, while it is still open. A sheet that only compares the two end dates cannot say this until the work is over.
 * - Rule: a project with no planned end is never late and never on time: it reads In progress (or Completed), and No dates when it has no dates at all.
 */

export type StandingId = "none" | "open" | "late" | "on-time" | "done-late" | "done";
export interface Standing { id: StandingId; label: string; days: number } // days: how many days late (0 when not late)
export interface ProjectDates { start?: string; plannedEnd?: string; actualEnd?: string }

const DAY = 86400000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (s: unknown): s is string => typeof s === "string" && ISO.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
// Whole days from one day to a later one. Negative when the second is earlier.
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

export function projectStanding(p: ProjectDates, today: string): Standing {
  const planned = isDay(p.plannedEnd) ? p.plannedEnd : "", done = isDay(p.actualEnd) ? p.actualEnd : "";
  if (done !== "") {
    if (planned === "") return { id: "done", label: "Completed", days: 0 };
    const late = daysBetween(planned, done);
    return late > 0 ? { id: "done-late", label: "Completed late", days: late } : { id: "on-time", label: "Completed on time", days: 0 };
  }
  if (planned === "") return isDay(p.start) ? { id: "open", label: "In progress", days: 0 } : { id: "none", label: "No dates", days: 0 };
  const over = daysBetween(planned, today);
  return over > 0 ? { id: "late", label: "Running late", days: over } : { id: "open", label: "In progress", days: 0 };
}

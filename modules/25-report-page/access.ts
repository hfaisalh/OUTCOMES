/**
 * access.ts
 *
 * What it does: the rules of who may open a report (DECISIONS 355): the log of tries, the lock after five wrong ones, how many times a report was opened, and a comparison that takes the same time whatever is typed.
 * Who calls it: the server's report handler (modules/00-platform/report-handler.ts), the Communications page and the tests. Depends on: types.ts. Pure: the time is passed in, so a test needs no clock.
 * Data flow: a message's ReportAccess and a time in; the new ReportAccess, or the seconds a lock has left, out.
 *
 * Rules:
 * - Rule: a link is locked once it has had five wrong tries in fifteen minutes, counted since the last time it was opened or reissued. While it is locked every try is refused, whatever is typed, even the right password. Fifteen minutes after the oldest of those tries it works again.
 * - Rule: the log holds the latest 60 tries. The number of times it was opened and the last time are kept apart, so trimming the log never changes them.
 * - Rule: two secrets are compared one character at a time without stopping at the first difference, so the time a check takes tells nobody how much of it was right.
 */

import { emptyAccess, LOG_CAP, MAX_TRIES, WINDOW_MS, type AccessOutcome, type ReportAccess } from "./types.js";

export const accessOf = (a: ReportAccess | undefined): ReportAccess => a ?? emptyAccess();

// --- The log ---
export function addAccess(a: ReportAccess | undefined, outcome: AccessOutcome, at: string): ReportAccess {
  const cur = accessOf(a);
  const log = [...cur.log, { at, outcome }].slice(-LOG_CAP);
  return { ...cur, log, ...(outcome === "opened" ? { opened: cur.opened + 1, lastOpenedAt: at } : {}), ...(outcome === "reissued" ? { reissued: cur.reissued + 1 } : {}) };
}

// --- The lock ---
// Seconds left on a lock, 0 when the link is open to tries.
export function lockedFor(a: ReportAccess | undefined, nowMs: number): number {
  const log = accessOf(a).log;
  const wrong: number[] = [];
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i] as { at: string; outcome: AccessOutcome };
    if (e.outcome === "opened" || e.outcome === "reissued") break; // a good try starts the count again
    if (e.outcome === "wrong" && nowMs - Date.parse(e.at) < WINDOW_MS) wrong.unshift(Date.parse(e.at));
  }
  if (wrong.length < MAX_TRIES) return 0;
  const oldest = wrong[wrong.length - MAX_TRIES] as number;
  return Math.max(1, Math.ceil((oldest + WINDOW_MS - nowMs) / 1000));
}

// --- Comparing secrets ---
export function sameSecret(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// What staff are told about a message's page: counts and times, never a secret.
export function summaryOf(a: ReportAccess | undefined): { opened: number; lastOpenedAt: string; revoked: boolean; reissued: number } {
  const x = accessOf(a);
  return { opened: x.opened, lastOpenedAt: x.lastOpenedAt, revoked: x.revokedAt !== "", reissued: x.reissued };
}

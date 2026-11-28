/**
 * lifecycle.ts
 *
 * What it does: the sponsorship lifecycle rules that sit around Allocate (DECISIONS 340): a renewal keeps its beneficiary, and a beneficiary who ends is handled the way the benefit's type says. It answers: which places are kept for a sponsor who may renew, and whether a gift whose beneficiary ended must wait for a person.
 * Who calls it: allocation.ts (suggestAllocations), so Allocate and the automatic run follow the same rules, and the Rules page for the wording. Depends on: the Allocation record type only. Pure: no database, no screen, so it can be ported to Apex (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule (renewal): when a sponsor's plan COMPLETES, the beneficiary stays kept for that sponsor and that benefit for the renewal days (60 unless changed). A new recurring gift from the same sponsor for the same benefit in that time takes the beneficiary back. Nobody else is given that place meanwhile.
 * - Rule: only a completed plan keeps a place. A cancelled plan, a plan released for missed payments, a paused plan, or a beneficiary who left, do not: the place is free at once.
 * - Rule (offboarding): when a beneficiary ends, the benefit's type decides. "Reallocate": the sponsor is given a new beneficiary at the next run. "Unallocated": the gift waits for a person to choose, and the automatic run leaves it alone.
 */

import type { Allocation } from "./allocation.js";

export const DEFAULT_RENEWAL_DAYS = 60;
export type OnEnd = "reallocate" | "unallocated";

const day = (d: string): number => Math.round(Date.parse(`${d.slice(0, 10)}T00:00:00Z`) / 86_400_000);

// --- Renewal: places kept for a sponsor ---
export interface KeptPlace { enrolmentId: string; supporterId: string; itemId: string; until: string }

// Who and what a gift is for, from its assignment key. Absent when not known.
export type WhoOf = (key: string) => { supporterId: string; itemId: string } | undefined;

// Rule: one kept place for each completed beneficiary allocation that ended no more than `renewalDays` ago and has a known sponsor.
export function keptPlaces(records: Allocation[], whoOf: WhoOf, today: string, renewalDays: number): KeptPlace[] {
  const out: KeptPlace[] = [];
  for (const r of records) {
    if (r.kind !== "beneficiary" || r.to === undefined || r.endReason !== "completed") continue;
    const who = whoOf(r.key);
    if (!who || who.supporterId === "") continue;
    const left = renewalDays - (day(today) - day(r.to));
    if (left < 0) continue;
    out.push({ enrolmentId: r.enrolmentId, supporterId: who.supporterId, itemId: who.itemId, until: new Date((day(r.to) + renewalDays) * 86_400_000).toISOString().slice(0, 10) });
  }
  return out;
}

// For one gift: the places kept for it (it should take these first) and the places kept for other sponsors (it must leave these alone).
export function keptFor(kept: KeptPlace[], supporterId: string, itemId: string): { mine: Set<string>; others: Set<string> } {
  const mine = new Set<string>();
  const others = new Set<string>();
  for (const k of kept) (k.supporterId === supporterId && k.itemId === itemId ? mine : others).add(k.enrolmentId);
  for (const id of mine) others.delete(id); // a place kept for this sponsor is never "someone else's" because of another old plan
  return { mine, others };
}

// --- Offboarding: a beneficiary ended ---
// Rule: a gift must wait for a person when it has no place now, its last place ended because the beneficiary left, and the benefit's type says "unallocated".
export function needsPerson(records: Allocation[], key: string, onEnd: OnEnd | undefined): boolean {
  if (onEnd !== "unallocated") return false;
  const mine = records.filter((r) => r.key === key && r.kind === "beneficiary");
  if (mine.some((r) => r.to === undefined)) return false;
  const last = [...mine].sort((a, b) => (a.to ?? "").localeCompare(b.to ?? "")).at(-1);
  return last?.endReason === "beneficiary-left";
}

/**
 * missed-payment.ts
 *
 * What it does: the rule for a sponsor whose payment has not arrived (DECISIONS 74, 339). It says how far behind a gift is, which allocated places a manager may be asked to release, what a manager can do (release, or keep waiting a number of days), and the reminder a report carries while the sponsor is behind.
 * Who calls it: the server (modules/00-platform/outcomes-handler.ts) for the Release approvals list and its two actions, Allocate (allocation.ts) so a gift that is too far behind asks for no new place, and the partner screens for the "payment behind" mark. Depends on: allocation.ts (the records) and outcomes.ts (daysOverdue). Pure: no database, no screen, so it can be ported to Apex (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule: a gift is BEHIND when its plan's next payment is overdue (days counted from the due date; 0 for a one-off, a paused, cancelled or completed plan, or a plan with nothing left to pay).
 * - Rule: behind for no more than the grace days (15 unless changed) is only a warning. The place is kept and the reports carry on.
 * - Rule: behind for more than the grace days makes the place eligible for release. Nothing is released by itself: a manager approves, or chooses to keep waiting for a number of days.
 * - Rule: approving ends the allocation with the reason "released", keeps it as history, and frees the place. The gift goes back to waiting.
 * - Rule: while a gift is behind for more than the grace days it asks for no new place. When the payment arrives it is allocated again and offered its previous place if still free.
 * - Rule: a payment that arrives takes the gift off the list by itself, and any "keep waiting" for it is forgotten.
 */

import { daysOverdue, DEFAULT_GRACE_DAYS } from "../05-outcomes/outcomes.js";
import type { Commitment } from "../04b-commitments/commitments.js";
import { isActive, type Allocation, type Allocations } from "./allocation.js";

// --- Types ---
export interface ReleaseHold { key: string; until: string; by: string; at: string } // "keep waiting": the release is not asked for again before `until` (YYYY-MM-DD)
export interface ReleaseItem { key: string; days: number } // a gift waiting for a manager's answer, with its days overdue
export const MAX_HOLD_DAYS = 90;
export { DEFAULT_GRACE_DAYS };

// --- How far behind ---
// The days overdue of every recurring gift, by its assignment key ("sub:" and the subscription id). Only gifts that are behind are listed.
export function behindByKey(commitments: Commitment[], today: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of commitments) {
    const d = daysOverdue(c, today);
    if (d > 0) out[`sub:${c.subscriptionId}`] = d;
  }
  return out;
}

export type PaymentState = "on-time" | "behind" | "release-due";
// Rule: on time, behind but inside the grace days, or behind for longer (a manager's answer is wanted).
export const paymentState = (days: number, graceDays: number): PaymentState => (days <= 0 ? "on-time" : days <= graceDays ? "behind" : "release-due");

// Rule: a gift unpaid beyond the grace days asks for no new place.
export const asksForNoPlace = (days: number | undefined, graceDays: number): boolean => (days ?? 0) > graceDays;

// --- The list a manager works from ---
// Rule: one line for each gift that holds a place (not an outcome), is behind for more than the grace days, and is not being kept waiting today. The most overdue first.
export function pendingReleases(records: Allocation[], behind: Record<string, number>, graceDays: number, holds: ReleaseHold[], today: string): ReleaseItem[] {
  const holding = new Set(records.filter((r) => r.kind === "beneficiary" && isActive(r)).map((r) => r.key));
  const held = new Set(holds.filter((h) => h.until > today).map((h) => h.key));
  return [...holding]
    .filter((k) => paymentState(behind[k] ?? 0, graceDays) === "release-due" && !held.has(k))
    .map((key) => ({ key, days: behind[key] as number }))
    .sort((a, b) => b.days - a.days || a.key.localeCompare(b.key));
}

// --- What a manager can do ---
type Done<T> = { value: T } | { error: string };

// Rule: approving ends every place the gift holds, today, with the reason "released". Only a gift that is really due can be released, so a stale screen cannot release a sponsor who has just paid.
export function approveRelease(allocations: Allocations, behind: Record<string, number>, graceDays: number, key: string, today: string): Done<Allocations> {
  if (paymentState(behind[key] ?? 0, graceDays) !== "release-due") return { error: "That release is not due." };
  let ended = 0;
  const records = allocations.records.map((r): Allocation => {
    if (r.key !== key || r.kind !== "beneficiary" || !isActive(r)) return r;
    ended++;
    return { ...r, to: today, endReason: "released" };
  });
  return ended === 0 ? { error: "That gift holds no place." } : { value: { ...allocations, records } };
}

// Rule: "keep waiting" holds the question for 1 to 90 days from today, with who chose it. A second choice for the same gift replaces the first.
export function keepWaiting(holds: ReleaseHold[], key: string, days: unknown, today: string, by: string, at: string): Done<ReleaseHold[]> {
  const n = Number(days);
  if (!Number.isInteger(n) || n < 1 || n > MAX_HOLD_DAYS) return { error: `Choose between 1 and ${MAX_HOLD_DAYS} days.` };
  const until = new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  return { value: [...holds.filter((h) => h.key !== key), { key, until, by, at }] };
}

// Rule: a hold is forgotten once it has passed, or the gift is no longer past the grace days (the payment arrived).
export const tidyHolds = (holds: ReleaseHold[], behind: Record<string, number>, graceDays: number, today: string): ReleaseHold[] => holds.filter((h) => h.until > today && paymentState(behind[h.key] ?? 0, graceDays) === "release-due");

// --- What the sponsor is told ---
// Rule (DECISIONS 339): while a sponsor is behind, even inside the grace days, the report carries a reminder that the beneficiary will be detached from their sponsorship if payments do not go through. Empty when the sponsor is on time.
export function reportReminder(days: number): string {
  return days > 0 ? "Your latest payment has not reached us. If payments do not go through, the beneficiary you sponsor will be detached from your sponsorship. Please check your payment method, or contact us if you need help." : "";
}

// What a partner may be told, without anything about the donor: that the payment is behind and how long is left.
export function partnerNotice(days: number, graceDays: number): string {
  const s = paymentState(days, graceDays);
  if (s === "on-time") return "";
  return s === "behind" ? `Payment behind by ${days} day${days === 1 ? "" : "s"}. The place is kept for now.` : `Payment behind by ${days} days. The organisation is deciding whether to release the place.`;
}

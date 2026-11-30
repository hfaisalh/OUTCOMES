/**
 * plans.ts
 *
 * What it does: works out recurring sponsorship plans from the payments, because Direct Debit and standing order gifts have no plan record in Salesforce (DECISIONS 386).
 * Who calls it: adapter.ts. Depends on: matching.ts. Pure.
 *
 * Rules:
 * - Rule: a payment repeats when it came from a recurring schedule, by Direct Debit or standing order, or belongs to a commitment.
 * - Rule: one plan is one donor and one outcome activity. Two payments of it on the same day are two plans (two children sponsored).
 * - Rule: a plan is active when its last payment is within 45 days of the newest payment in the file, and its next payment is a month later. Otherwise it is stopped.
 * - Rule: an anonymous donor's payments are never joined into a plan.
 */

import type { SfRecord } from "./files.js";
import { donorOf, isoDay, norm, slug } from "./matching.js";

export const ACTIVE_DAYS = 45;
export interface PlanFacts { id: string; number: number; status: "active" | "cancelled"; nextDue: string; paid: number }

export const repeats = (g: SfRecord): boolean =>
  g["Channel"] === "Recurring Schedule" || /direct debit|standing order/i.test(g["Payment Method"] ?? "") || !["", "-"].includes((g["Gift Commitment: Name"] ?? "").trim());

const monthAfter = (d: string): string => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString().slice(0, 10); };

// The plan facts of each repeating line, by the line's name. `newest` is the newest payment day in the whole file.
export function plansOf(lines: SfRecord[], newest: string): Map<string, PlanFacts> {
  const sameDay = new Map<string, number>();
  const plans = new Map<string, { name: string; day: string }[]>();
  for (const g of [...lines].sort((a, b) => isoDay(a["Donation Date"] ?? "").localeCompare(isoDay(b["Donation Date"] ?? "")) || (a["Name"] ?? "").localeCompare(b["Name"] ?? ""))) {
    const donor = donorOf(g["Legacy Donor Name"] ?? "");
    if (!repeats(g) || donor.no === "" || norm(donor.name) === "anonymous") continue;
    const base = `SF-R:${donor.no}:${slug(g["Outcome Activity: Name"] ?? "")}`;
    const day = isoDay(g["Donation Date"] ?? "");
    const nth = (sameDay.get(`${base}|${day}`) ?? 0) + 1;
    sameDay.set(`${base}|${day}`, nth);
    const id = nth === 1 ? base : `${base}:${nth}`;
    plans.set(id, [...(plans.get(id) ?? []), { name: g["Name"] ?? "", day }]);
  }
  const cutoff = new Date(Date.parse(`${newest}T00:00:00Z`) - ACTIVE_DAYS * 86400000).toISOString().slice(0, 10);
  const out = new Map<string, PlanFacts>();
  for (const [id, list] of plans) {
    const last = list[list.length - 1]!.day;
    const active = last >= cutoff;
    list.forEach((l, i) => out.set(l.name, { id, number: i + 1, status: active ? "active" : "cancelled", nextDue: active ? monthAfter(last) : "", paid: list.length }));
  }
  return out;
}

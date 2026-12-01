/**
 * plans.ts
 *
 * What it does: works out recurring sponsorship plans from the payments, because many have no plan record in Salesforce, and finds the sponsorship payments that need a person (DECISIONS 386, 389).
 * Who calls it: adapter.ts. Depends on: matching.ts. Pure.
 *
 * Rules:
 * - Rule: a payment is known to repeat when it came from a recurring schedule, by Direct Debit or standing order, or belongs to a commitment.
 * - Rule: for a sponsorship, payments of the same donor, outcome activity and amount about a month apart are one plan, however they were paid (DECISIONS 389).
 * - Rule: two payments of one amount on the same day are two plans (two children). Different amounts are different plans.
 * - Rule: about a month apart means 20 days or more, up to 95 (a missed month or two). A longer gap starts a new plan.
 * - Rule: a plan is active when its last payment is within 45 days of the newest payment in the file, and its next payment is a month later. Otherwise it is stopped.
 * - Rule: an anonymous donor's payments are never joined into a plan.
 * - Rule: a sponsorship payment outside every plan is held when its donor has a plan for the same benefit, or it is worth three months or more (DECISIONS 389).
 */

import { USUAL, type PayRules } from "../04b-commitments/pay-rules.js";
import type { SfRecord } from "./files.js";
import { donorOf, isoDay, norm, slug } from "./matching.js";

// The numbers are the usual ones unless an organisation changed them on the Rules page (DECISIONS 395).
export interface PlanFacts { id: string; number: number; status: "active" | "cancelled"; nextDue: string; paid: number }
export type Unsure = "mayBelongToPlan" | "severalMonths";

const BENEFIT = "Outcome Activity: Benefit: Benefit Name";
export const flagged = (g: SfRecord): boolean =>
  g["Channel"] === "Recurring Schedule" || /direct debit|standing order/i.test(g["Payment Method"] ?? "") || !["", "-"].includes((g["Gift Commitment: Name"] ?? "").trim());

const monthAfter = (d: string): string => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString().slice(0, 10); };
const gap = (a: string, b: string): number => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;
const total = (g: SfRecord): number => Number((g["Converted Original Amount"] ?? "").replace(/,/g, "")) || 0;
const dayOf = (g: SfRecord): string => isoDay(g["Donation Date"] ?? "");
const known = (g: SfRecord): { no: string; joinable: boolean } => { const d = donorOf(g["Legacy Donor Name"] ?? ""); return { no: d.no, joinable: d.no !== "" && norm(d.name) !== "anonymous" }; };

// The plan facts of each line that belongs to a plan, by the line's name. `newest` is the newest payment day in the whole file.
export function plansOf(lines: SfRecord[], newest: string, sponsorship: (g: SfRecord) => boolean, rules: PayRules = USUAL): Map<string, PlanFacts> {
  const { minGap, maxGap, activeDays } = rules;
  // Lines that may be joined, by donor, activity, amount and which one of that day they are.
  const sameDay = new Map<string, number>();
  const groups = new Map<string, SfRecord[]>();
  for (const g of [...lines].sort((a, b) => dayOf(a).localeCompare(dayOf(b)) || (a["Name"] ?? "").localeCompare(b["Name"] ?? ""))) {
    const donor = known(g);
    if (!donor.joinable || !(flagged(g) || sponsorship(g))) continue;
    const base = `SF-R:${donor.no}:${slug(g["Outcome Activity: Name"] ?? "")}:${Math.round(total(g) * 100)}`;
    const nth = (sameDay.get(`${base}|${dayOf(g)}`) ?? 0) + 1;
    sameDay.set(`${base}|${dayOf(g)}`, nth);
    const key = nth === 1 ? base : `${base}:${nth}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  // Chains of payments about a month apart. A known repeating payment is always in its chain.
  const chains: { id: string; lines: SfRecord[] }[] = [];
  for (const [key, list] of groups) {
    const mine: SfRecord[][] = [];
    for (const g of list) {
      const open = mine[mine.length - 1];
      const since = open ? gap(dayOf(open[open.length - 1]!), dayOf(g)) : 0;
      if (open && since <= maxGap && (since >= minGap || (flagged(g) && flagged(open[open.length - 1]!)))) open.push(g);
      else mine.push([g]);
    }
    mine.filter((c) => c.length > 1 || c.some(flagged)).forEach((c, i) => chains.push({ id: i === 0 ? key : `${key}~${i + 1}`, lines: c }));
  }
  const cutoff = new Date(Date.parse(`${newest}T00:00:00Z`) - activeDays * 86400000).toISOString().slice(0, 10);
  const out = new Map<string, PlanFacts>();
  for (const { id, lines: list } of chains) {
    const last = dayOf(list[list.length - 1]!);
    const active = last >= cutoff;
    list.forEach((g, i) => out.set(g["Name"] ?? "", { id, number: i + 1, status: active ? "active" : "cancelled", nextDue: active ? monthAfter(last) : "", paid: list.length }));
  }
  return out;
}

// The most usual price of one unit of each sponsorship benefit.
function usualUnits(lines: SfRecord[]): Map<string, number> {
  const seen = new Map<string, Map<number, number>>();
  for (const g of lines) {
    const unit = total(g) / (Number(g["Quantity"]) || 1);
    const m = seen.get(g[BENEFIT] ?? "") ?? new Map<number, number>();
    seen.set(g[BENEFIT] ?? "", m.set(unit, (m.get(unit) ?? 0) + 1));
  }
  return new Map([...seen].map(([b, m]) => [b, [...m].sort((a, x) => x[1] - a[1])[0]![0]]));
}

// The sponsorship payments outside every plan that a person must look at, by the line's name.
export function unsureLines(lines: SfRecord[], plans: Map<string, PlanFacts>, sponsorship: (g: SfRecord) => boolean, rules: PayRules = USUAL): Map<string, Unsure> {
  const mine = lines.filter(sponsorship);
  const planned = new Set(mine.filter((g) => plans.has(g["Name"] ?? "")).map((g) => `${known(g).no}|${g[BENEFIT]}`));
  const usual = usualUnits(mine);
  const out = new Map<string, Unsure>();
  for (const g of mine) {
    const donor = known(g);
    if (plans.has(g["Name"] ?? "") || !donor.joinable) continue;
    if (planned.has(`${donor.no}|${g[BENEFIT]}`)) out.set(g["Name"] ?? "", "mayBelongToPlan");
    else if (total(g) >= rules.monthsHeld * (usual.get(g[BENEFIT] ?? "") ?? Infinity)) out.set(g["Name"] ?? "", "severalMonths");
  }
  return out;
}

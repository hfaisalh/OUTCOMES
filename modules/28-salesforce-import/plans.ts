/**
 * plans.ts
 *
 * What it does: works out recurring sponsorship plans from the payments, because many have no plan record in Salesforce, and finds the sponsorship payments that need a person (DECISIONS 386, 389).
 * Who calls it: adapter.ts. Depends on: matching.ts. Pure.
 *
 * Rules:
 * - Rule: a payment is known to repeat when it came from a recurring schedule, by Direct Debit or standing order, or belongs to a commitment.
 * - Rule: for a sponsorship, payments of the same donor, benefit and amount about a month apart are one plan, however they were paid (DECISIONS 389).
 * - Rule: payments are joined by benefit, not by outcome activity: Salesforce gives the same sponsorship a different activity from month to month (DECISIONS 464).
 * - Rule: a gift's reference names its Direct Debit: "DD-225A-3" and "DD-225A" are both Direct Debit 225, sponsorship A. Those payments are one plan,
 *   whatever the amount, the gap or how a catch-up payment was made, and are never joined by pattern (DECISIONS 465). Any other reference uses the pattern rule.
 * - Rule: the last number of the reference is not trusted as the instalment: in the real files it repeats and skips. Payments are numbered by date.
 * - Rule: a plan keeps the ID it had when plans were joined by activity, taken from its earliest payment, so nothing assigned to a correct plan is lost.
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
const ACTIVITY = "Outcome Activity: Name";
export const flagged = (g: SfRecord): boolean =>
  g["Channel"] === "Recurring Schedule" || /direct debit|standing order/i.test(g["Payment Method"] ?? "") || !["", "-"].includes((g["Gift Commitment: Name"] ?? "").trim());

const monthAfter = (d: string): string => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString().slice(0, 10); };
const gap = (a: string, b: string): number => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;
const total = (g: SfRecord): number => Number((g["Converted Original Amount"] ?? "").replace(/,/g, "")) || 0;
const dayOf = (g: SfRecord): string => isoDay(g["Donation Date"] ?? "");
const known = (g: SfRecord): { no: string; joinable: boolean } => { const d = donorOf(g["Legacy Donor Name"] ?? ""); return { no: d.no, joinable: d.no !== "" && norm(d.name) !== "anonymous" }; };

// Rule (DECISIONS 465): the Direct Debit and sponsorship a gift's reference names, "" when it names none. "DD-225A-3" and "DD-225A" give "225A".
const DD_REF = /^DD-(\d+[A-Z]?)(-\d+)?$/i;
export const ddPlan = (g: SfRecord): string => (DD_REF.exec((g["Legacy Reference No."] ?? "").trim())?.[1] ?? "").toUpperCase();

// The plans a reference names: one for each donor, Direct Debit, benefit and place in the day (two lines of one benefit on one day are two sponsorships).
function chainsByReference(lines: SfRecord[]): { id: string; lines: SfRecord[] }[] {
  const sameDay = new Map<string, number>();
  const groups = new Map<string, SfRecord[]>();
  for (const g of [...lines].sort((a, b) => dayOf(a).localeCompare(dayOf(b)) || (a["Name"] ?? "").localeCompare(b["Name"] ?? ""))) {
    const donor = known(g);
    if (!donor.joinable || ddPlan(g) === "") continue;
    const base = `SF-DD:${donor.no}:${ddPlan(g)}:${slug((g[BENEFIT] ?? "").trim() || (g[ACTIVITY] ?? ""))}`;
    const nth = (sameDay.get(`${base}|${dayOf(g)}`) ?? 0) + 1;
    sameDay.set(`${base}|${dayOf(g)}`, nth);
    const key = nth === 1 ? base : `${base}:${nth}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  return [...groups].map(([id, list]) => ({ id, lines: list }));
}

// The chains of payments about a month apart, when lines are grouped by donor, `what` (a benefit or an activity) and amount.
function chainsBy(lines: SfRecord[], what: (g: SfRecord) => string, sponsorship: (g: SfRecord) => boolean, rules: PayRules): { id: string; lines: SfRecord[] }[] {
  const { minGap, maxGap } = rules;
  // Lines that may be joined, by donor, what they pay for, amount and which one of that day they are.
  // Same-day lines are taken in the order of their activity, so two sponsorships paid on one day keep their own run from month to month.
  const sameDay = new Map<string, number>();
  const groups = new Map<string, SfRecord[]>();
  const order = (a: SfRecord, b: SfRecord): number => dayOf(a).localeCompare(dayOf(b)) || (a[ACTIVITY] ?? "").localeCompare(b[ACTIVITY] ?? "") || (a["Name"] ?? "").localeCompare(b["Name"] ?? "");
  for (const g of [...lines].sort(order)) {
    const donor = known(g);
    if (!donor.joinable || !(flagged(g) || sponsorship(g))) continue;
    const base = `SF-R:${donor.no}:${slug(what(g))}:${Math.round(total(g) * 100)}`;
    const nth = (sameDay.get(`${base}|${dayOf(g)}`) ?? 0) + 1;
    sameDay.set(`${base}|${dayOf(g)}`, nth);
    const key = nth === 1 ? base : `${base}:${nth}`;
    groups.set(key, [...(groups.get(key) ?? []), g]);
  }
  // A known repeating payment is always in its chain.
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
  return chains;
}

// The plan facts of each line that belongs to a plan, by the line's name. `newest` is the newest payment day in the whole file.
export function plansOf(lines: SfRecord[], newest: string, sponsorship: (g: SfRecord) => boolean, rules: PayRules = USUAL): Map<string, PlanFacts> {
  // Rule (DECISIONS 464): payments are joined by benefit. The ID is the one the plan had when plans were joined by activity name,
  // taken from its earliest payment, so a plan that was never split keeps its ID and everything assigned to it.
  const earlier = new Map<string, string>();
  for (const c of chainsBy(lines, (g) => g[ACTIVITY] ?? "", sponsorship, rules)) for (const g of c.lines) earlier.set(g["Name"] ?? "", c.id);
  const taken = new Set<string>();
  const named = chainsByReference(lines);
  const rest = lines.filter((g) => !(known(g).joinable && ddPlan(g) !== ""));
  const chains = [...named, ...chainsBy(rest, (g) => (g[BENEFIT] ?? "").trim() || (g[ACTIVITY] ?? ""), sponsorship, rules)].map((c) => {
    const kept = c.lines.map((g) => earlier.get(g["Name"] ?? "") ?? "").find((id) => id !== "" && !taken.has(id));
    const id = kept ?? (taken.has(c.id) ? `${c.id}~b` : c.id);
    taken.add(id);
    return { id, lines: c.lines };
  });
  const cutoff = new Date(Date.parse(`${newest}T00:00:00Z`) - rules.activeDays * 86400000).toISOString().slice(0, 10);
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

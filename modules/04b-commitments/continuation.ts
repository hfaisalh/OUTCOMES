/**
 * continuation.ts
 *
 * What it does: notices that a new recurring plan may be an old one carried on, for example after a donor changed their Direct Debit details, and applies a person's answer (DECISIONS 383).
 * Who calls it: assignment and allocation (to hold the old place), the pick-up (to keep a joined plan joined), Needs attention (to ask) and the answer (modules/00-platform/outcomes/continuation.ts). Depends on: the work order type only. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the work orders and today's date in; the open questions, or changed copies of the work orders, out.
 *
 * Rules:
 * - Rule: the next payment is expected on the plan's next due date, else a month after its last payment. The place is held until 7 days after that.
 * - Rule: another plan is "similar" when it is the same donor and the same benefit under another plan ID, first paid after the old plan's last payment and no more than 45 days after the expected date. The amount may differ.
 * - Rule: it is asked when the old plan is cancelled, or the expected date has passed unpaid. While unanswered, the old plan keeps its place, even past the 7 days, and the new plan is not given one.
 * - Rule: Yes joins the new plan to the old one's journey: its payments count as the old plan's, now and at every later import. No is remembered for that pair and never asked again.
 * - Rule: a plan that completed its term is a renewal, not a continuation, and is left to the renewal rules.
 */

import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { payRulesOf, type SavedPayRules } from "./pay-rules.js";

export interface Continuation { oldSub: string; newSub: string; supporterName: string; itemName: string; oldAmount: number; newAmount: number; currency: string; expected: string; holdUntil: string; newFirstPaid: string }

const day = (d: string): string => d.slice(0, 10);
const isDay = (d: string): boolean => /^\d{4}-\d{2}-\d{2}/.test(d) && !Number.isNaN(Date.parse(day(d))); // a line with no usable date says nothing about when the next payment is due
const addDays = (d: string, n: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const monthAfter = (d: string): string => { const x = new Date(`${d}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1); return x.toISOString().slice(0, 10); };

interface Plan { sub: string; lines: WorkOrder[]; first: WorkOrder; last: WorkOrder; status: string; expected: string; refused: Set<string> }

function plansOf(orders: WorkOrder[]): Plan[] {
  const bySub = new Map<string, WorkOrder[]>();
  for (const w of orders) if ((w.subscriptionId ?? "") !== "" && w.status !== "excluded" && w.legacyUpload !== true && isDay(w.paidDate ?? "")) bySub.set(w.subscriptionId, [...(bySub.get(w.subscriptionId) ?? []), w]);
  return [...bySub].map(([sub, list]) => {
    const lines = [...list].sort((a, b) => a.paidDate.localeCompare(b.paidDate) || a.key.localeCompare(b.key));
    const last = lines[lines.length - 1]!;
    const newest = [...lines].reverse().find((l) => l.planStatus !== undefined);
    const due = day(last.planNextDue ?? "");
    return { sub, lines, first: lines[0]!, last, status: newest?.planStatus ?? "", expected: isDay(due) && due > day(last.paidDate) ? due : monthAfter(day(last.paidDate)), refused: new Set(lines.flatMap((l) => l.notContinuing ?? [])) };
  });
}

// Every question still waiting for an answer. Each old plan and each new plan appears in at most one.
export function openContinuations(orders: WorkOrder[], today: string, rules?: SavedPayRules): Continuation[] {
  const { matchDays, holdDays } = payRulesOf(rules);
  const plans = plansOf(orders);
  const out: Continuation[] = [];
  const used = new Set<string>();
  const broken = plans.filter((p) => p.status !== "completed" && p.status !== "paused" && (p.status === "cancelled" || today > p.expected)).sort((a, b) => a.expected.localeCompare(b.expected) || a.sub.localeCompare(b.sub));
  for (const old of broken) {
    const match = plans
      .filter((n) => n.sub !== old.sub && !used.has(n.sub) && !n.refused.has(old.sub) && n.status !== "cancelled" && n.status !== "completed")
      .filter((n) => n.first.supporterId !== "" && n.first.supporterId === old.last.supporterId && n.first.itemId === old.last.itemId)
      .filter((n) => day(n.first.paidDate) > day(old.last.paidDate) && day(n.first.paidDate) <= addDays(old.expected, matchDays))
      .sort((a, b) => a.first.paidDate.localeCompare(b.first.paidDate) || a.sub.localeCompare(b.sub))[0];
    if (!match) continue;
    used.add(match.sub);
    used.add(old.sub);
    out.push({ oldSub: old.sub, newSub: match.sub, supporterName: old.last.supporterName, itemName: old.last.itemName, oldAmount: old.last.amount, newAmount: match.first.amount, currency: match.first.currency ?? "", expected: old.expected, holdUntil: addDays(old.expected, holdDays), newFirstPaid: day(match.first.paidDate) });
  }
  return out;
}

// The work orders as assignment and allocation should see them: a cancelled plan still inside its 7 days, or with a question open, counts as running, so it keeps its place.
export function holdPlans(orders: WorkOrder[], today: string, rules?: SavedPayRules): WorkOrder[] {
  const asked = new Set(openContinuations(orders, today, rules).map((c) => c.oldSub));
  const { holdDays } = payRulesOf(rules);
  const held = new Set(plansOf(orders).filter((p) => p.status === "cancelled" && (asked.has(p.sub) || today <= addDays(p.expected, holdDays))).map((p) => p.sub));
  return held.size === 0 ? orders : orders.map((w) => (held.has(w.subscriptionId) && w.planStatus === "cancelled" ? { ...w, planStatus: "active" } : w));
}

// The new plans waiting for an answer: they are not given a place meanwhile.
export const awaitingPlans = (orders: WorkOrder[], today: string, rules?: SavedPayRules): Set<string> => new Set(openContinuations(orders, today, rules).map((c) => `sub:${c.newSub}`));

// Later imports carry the CRM's own plan ID. A joined plan is read as the old one.
// Rule (DECISIONS 484): the payment keeps the CRM's own plan ID beside the plan it was joined to, as the first joined payments do. Without it the
// payment's number was compared with another plan's numbering, and instalments were called missing that never were.
export function keepJoined<T extends { subscriptionId: string; crmSubscriptionId?: string }>(lines: T[], saved: WorkOrder[]): T[] {
  const joined = new Map(saved.filter((w) => (w.crmSubscriptionId ?? "") !== "").map((w) => [w.crmSubscriptionId as string, w.subscriptionId]));
  return joined.size === 0 ? lines : lines.map((l) => (joined.has(l.subscriptionId) ? { ...l, subscriptionId: joined.get(l.subscriptionId) as string, crmSubscriptionId: l.crmSubscriptionId || l.subscriptionId } : l));
}

// A person's answer. Returns only the work orders that changed.
// Rule: each payment keeps the plan ID the CRM gave it, even when the plan it was joined to is joined again, so a later import still recognises it.
export function answerContinuation(orders: WorkOrder[], today: string, oldSub: string, newSub: string, same: boolean, rules?: SavedPayRules): { changed: WorkOrder[] } | { error: string } {
  if (!openContinuations(orders, today, rules).some((c) => c.oldSub === oldSub && c.newSub === newSub)) return { error: "That question is no longer open. Refresh the page." };
  const mine = orders.filter((w) => w.subscriptionId === newSub);
  return { changed: mine.map((w) => (same ? { ...w, subscriptionId: oldSub, crmSubscriptionId: w.crmSubscriptionId || w.subscriptionId } : { ...w, notContinuing: [...new Set([...(w.notContinuing ?? []), oldSub])] })) };
}

// Records made for the new plan before it was joined are dropped: the old plan's own records carry on.
export const dropNewPlan = <T extends { key: string }>(records: T[], newSub: string): T[] => records.filter((r) => r.key !== `sub:${newSub}`);

// Rule (DECISIONS 398): several questions answered Yes in one go. Only the pairs given are answered, in order. One that is no longer open (an earlier answer changed it) is left for the person.
export function answerMany(orders: WorkOrder[], today: string, pairs: [string, string][], rules?: SavedPayRules): { changed: WorkOrder[]; done: [string, string][]; left: number } {
  let now = orders;
  const changed = new Map<string, WorkOrder>();
  const done: [string, string][] = [];
  for (const [oldSub, newSub] of pairs) {
    const r = answerContinuation(now, today, oldSub, newSub, true, rules);
    if ("error" in r) continue;
    const by = new Map(r.changed.map((w) => [w.key, w]));
    now = now.map((w) => by.get(w.key) ?? w);
    for (const w of r.changed) changed.set(w.key, w);
    done.push([oldSub, newSub]);
  }
  return { changed: [...changed.values()], done, left: pairs.length - done.length };
}

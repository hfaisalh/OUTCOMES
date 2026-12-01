/**
 * donor-join.ts
 *
 * What it does: keeps the answers to "is this the same donor?" and moves the Salesforce gifts to the CRM donor, or back again (DECISIONS 403).
 * Who calls it: modules/00-platform/outcomes/donor-match.ts and the import handler. Depends on: donor-match.ts and the work order type. Pure.
 * Data flow: saved suggestions, saved work orders and a person's answer in; the new suggestions and the work orders that changed out.
 *
 * Rules:
 * - Rule: only Salesforce gifts move. CRM gifts are never touched.
 * - Rule: a moved gift remembers its Salesforce donor number, so the join can be undone and a later upload does not call it a change.
 * - Rule: an answered question is never replaced by a new suggestion.
 * - Rule (DECISIONS 405): while the setting is on, a clear match is joined without asking. It can be undone, and an undone one is never joined by the rule again.
 * - Rule: only the donors listed in an answer are changed, and each only with the CRM donor shown to the person.
 */

import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { isClear, type DonorMatch } from "./donor-match.js";

export type DonorAnswer = "same" | "different" | "undo";
export type DonorPair = [donorNo: string, crmId: string];

// New suggestions replace the unanswered ones. Answered ones stay.
export function mergeMatches(saved: DonorMatch[], found: DonorMatch[]): DonorMatch[] {
  const answered = saved.filter((m) => m.answer);
  const done = new Set(answered.map((m) => m.donorNo));
  const undone = new Set(saved.filter((m) => m.noAuto).map((m) => m.donorNo));
  return [...answered, ...found.filter((m) => !done.has(m.donorNo)).map((m) => (undone.has(m.donorNo) ? { ...m, noAuto: true } : m))];
}

export function joinDonors(orders: WorkOrder[], matches: DonorMatch[]): WorkOrder[] {
  const same = new Map(matches.filter((m) => m.answer === "same").map((m) => [`SF-${m.donorNo}`, m]));
  return orders.flatMap((w) => {
    const m = w.source === "salesforce" ? same.get(w.supporterId) : undefined;
    return m ? [{ ...w, supporterId: m.crmId, supporterName: m.crmName || w.supporterName, sfDonor: m.donorNo }] : [];
  });
}

export function unjoinDonor(orders: WorkOrder[], m: DonorMatch): WorkOrder[] {
  return orders.filter((w) => w.sfDonor === m.donorNo).map(({ sfDonor: _no, ...w }) => ({ ...w, supporterId: `SF-${m.donorNo}`, supporterName: m.sfName }));
}

export function answerDonors(matches: DonorMatch[], orders: WorkOrder[], pairs: DonorPair[], answer: DonorAnswer, at: string): { matches: DonorMatch[]; changed: WorkOrder[]; done: number } {
  const asked = new Set(pairs.map(([no, id]) => `${no}|${id}`));
  // An answer needs an open question; an undo needs an answered one.
  const hit = matches.filter((m) => asked.has(`${m.donorNo}|${m.crmId}`) && (answer === "undo") === Boolean(m.answer));
  const next = new Map(hit.map((m) => {
    const { answer: _a, answeredAt: _t, by: _b, ...open } = m;
    return [m.donorNo, answer === "undo" ? { ...open, noAuto: true } : { ...open, answer, answeredAt: at }];
  }));
  const changed = answer === "same" ? joinDonors(orders, [...next.values()]) : answer === "undo" ? hit.filter((m) => m.answer === "same").flatMap((m) => unjoinDonor(orders, m)) : [];
  return { matches: matches.map((m) => next.get(m.donorNo) ?? m), changed, done: hit.length };
}

export function autoJoin(matches: DonorMatch[], orders: WorkOrder[], at: string): { matches: DonorMatch[]; changed: WorkOrder[]; joined: number } {
  const clear = matches.filter((m) => !m.answer && !m.noAuto && isClear(m));
  const done = new Set(clear.map((m) => m.donorNo));
  const r = answerDonors(matches, orders, clear.map((m) => [m.donorNo, m.crmId]), "same", at);
  return { matches: r.matches.map((m) => (done.has(m.donorNo) ? { ...m, by: "auto" as const } : m)), changed: r.changed, joined: r.done };
}

/**
 * lookalikes.ts
 *
 * What it does: finds Salesforce gifts that are probably gifts the CRM files already brought, although no order number says so (DECISIONS 388).
 * Who calls it: adapter.ts. Depends on: matching.ts. Pure.
 *
 * Rules:
 * - Rule: the pair has the same item, the same price of one unit and dates within 3 days.
 * - Rule: the donor is the same CRM donor, or, failing that, has the same name (never "Anonymous").
 * - Rule: each CRM gift pairs with one Salesforce gift only. Same-donor pairs are taken first.
 * - Rule: a CRM gift already recognised by its order number is not paired again.
 */

import { USUAL } from "../04b-commitments/pay-rules.js";
import { daysApart, person, type Existing } from "./matching.js";

export const NEAR_DAYS = USUAL.alikeDays; // a setting (DECISIONS 395)
export interface Candidate { id: string; donorId: string; donorName: string; itemId: string; unit: number; day: string }

export function lookalikes(candidates: Candidate[], existing: Existing[], taken: Set<string>, nearDays = NEAR_DAYS): Set<string> {
  const free = new Map<string, Existing[]>();
  const at = (itemId: string, unit: number): string => `${itemId}|${Math.round(unit * 100)}`;
  for (const w of existing) if (!w.source && !taken.has(w.key) && w.paidDate !== "") free.set(at(w.itemId, w.amount), [...(free.get(at(w.itemId, w.amount)) ?? []), w]);
  const used = new Set<string>(), out = new Set<string>();
  const sorted = [...candidates].sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
  for (const sameDonor of [true, false]) {
    for (const c of sorted) {
      if (out.has(c.id)) continue;
      const name = person(c.donorName);
      const match = (free.get(at(c.itemId, c.unit)) ?? [])
        .filter((w) => !used.has(w.key) && daysApart(w.paidDate, c.day) <= nearDays && (sameDonor ? w.supporterId === c.donorId : name !== "anonymous" && name !== "" && person(w.supporterName) === name))
        .sort((a, b) => daysApart(a.paidDate, c.day) - daysApart(b.paidDate, c.day))[0];
      if (match) { used.add(match.key); out.add(c.id); }
    }
  }
  return out;
}

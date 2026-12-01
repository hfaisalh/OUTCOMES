/**
 * split-parts.ts
 *
 * What it does: puts back together a monthly payment that Salesforce recorded as two or more lines on one day, for example 20 and 30 in January where 50 is paid every other month (DECISIONS 392).
 * Who calls it: adapter.ts, before plans are worked out. Depends on: matching.ts and plans.ts. Pure.
 *
 * Rules: the lines of one day are one payment only when all of these hold.
 * - Rule: the same donor (never anonymous) and outcome activity, each a repeating payment (recurring schedule, Direct Debit, standing order or commitment) of one unit.
 * - Rule: their amounts differ, and none of those amounts is paid by this donor for this activity on any other day. Equal or recurring amounts are separate plans (two children).
 * - Rule: together they equal one line of this donor and activity on another day, no further away than monthly payments may be (95 days unless changed).
 * The joined line keeps the first line's name and shows every reference.
 */

import type { SfRecord } from "./files.js";
import { donorOf, isoDay, norm } from "./matching.js";
import { flagged } from "./plans.js";
import { USUAL } from "../04b-commitments/pay-rules.js";

const pence = (g: SfRecord): number => Math.round((Number((g["Converted Original Amount"] ?? "").replace(/,/g, "")) || 0) * 100);
const dayOf = (g: SfRecord): string => isoDay(g["Donation Date"] ?? "");
const apart = (a: string, b: string): number => Math.abs(Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000;

// joined: the first line's name to the line that replaces it. absorbed: the names of the other lines, which are not loaded on their own.
export function joinParts(lines: SfRecord[], maxGap = USUAL.maxGap): { joined: Map<string, SfRecord>; absorbed: Set<string> } {
  const sets = new Map<string, SfRecord[]>();
  for (const g of lines) {
    const d = donorOf(g["Legacy Donor Name"] ?? "");
    if (d.no === "" || norm(d.name) === "anonymous") continue;
    const key = `${d.no}|${norm(g["Outcome Activity: Name"] ?? "")}`;
    sets.set(key, [...(sets.get(key) ?? []), g]);
  }
  const joined = new Map<string, SfRecord>(), absorbed = new Set<string>();
  for (const mine of sets.values()) {
    const days = new Map<string, SfRecord[]>();
    for (const g of mine) days.set(dayOf(g), [...(days.get(dayOf(g)) ?? []), g]);
    for (const [day, same] of days) {
      if (same.length < 2 || !same.every((g) => flagged(g) && (Number(g["Quantity"]) || 1) === 1)) continue;
      const amounts = same.map(pence);
      const elsewhere = mine.filter((g) => dayOf(g) !== day);
      if (new Set(amounts).size !== amounts.length || elsewhere.some((g) => amounts.includes(pence(g)))) continue;
      const sum = amounts.reduce((a, b) => a + b, 0);
      if (!elsewhere.some((g) => pence(g) === sum && apart(day, dayOf(g)) <= maxGap)) continue;
      const [first, ...rest] = [...same].sort((a, b) => (a["Name"] ?? "").localeCompare(b["Name"] ?? ""));
      const refs = [first!, ...rest].map((g) => (g["Legacy Reference No."] ?? "").trim()).filter((r) => r !== "");
      joined.set(first!["Name"] ?? "", { ...first!, "Converted Original Amount": (sum / 100).toFixed(2), "Legacy Reference No.": [...new Set(refs)].join(" + ") });
      for (const g of rest) absorbed.add(g["Name"] ?? "");
    }
  }
  return { joined, absorbed };
}

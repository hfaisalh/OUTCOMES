/**
 * shared-work.ts
 *
 * What it does: a shared outcome is ONE piece of work (DECISIONS 342). Gifts that together fund one outcome (pooling.ts) are delivered once. The partner's work starts when the outcome is funded, its steps are taken once, and every donor's gift moves through the stages together.
 * Who calls it: modules/12-progress/context.ts (so every Progress page, the Dashboard, the partner's screens and Automation read the same), the server and the demo, which work out `shared` once from the allocations. Depends on: the Allocation type and the progress entry type. Pure: no database, no screen, so it can be ported to Apex (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule: only an outcome made from shared gifts (every record marked `pooled`) is shared work. An older outcome, one gift to one outcome, works exactly as before.
 * - Rule: the work is COLLECTING until the units of the gifts in it, taken in the order they came, reach the whole. It has no start, no clock and no steps until then, so its gifts are not yet in Progress.
 * - Rule: the work starts the day the last unit arrived (the day it became funded). Every gift in it counts from that day.
 * - Rule: the first gift to join is the LEAD. A step taken for any gift of the outcome is recorded once, under the lead, and every gift of the outcome shows it. A gift that stops later does not undo work already started.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { unitsOfItem } from "../02-project-rules/benefits.js";
import type { Allocation } from "./allocation.js";

// --- Types ---
export interface SharedWork { ref: string; lead: string; held: number; whole: number; fundedAt?: string; members: string[] }
type Entry = { key: string; kind: string; id: string; at: string; by: string; reason?: string };

// --- Which outcomes are shared work ---
// `whole` gives the units that make one whole outcome for an allocation (by its benefit and workflow). The result is keyed by every gift of a shared outcome.
export function sharedWork(records: Allocation[], whole: (p: Allocation) => number): Record<string, SharedWork> {
  const byRef = new Map<string, Allocation[]>();
  for (const r of records) if (r.kind === "outcome" && r.outcomeRef !== "") byRef.set(r.outcomeRef, [...(byRef.get(r.outcomeRef) ?? []), r]);
  const out: Record<string, SharedWork> = {};
  for (const [ref, list] of byRef) {
    if (!list.every((p) => p.pooled === true)) continue; // an older outcome is not shared work
    const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key));
    const w = Math.max(1, whole(sorted[0] as Allocation));
    let sum = 0;
    let fundedAt: string | undefined;
    for (const p of sorted) { sum += p.parts; if (sum >= w) { fundedAt = p.at; break; } }
    const members = [...new Set(sorted.map((p) => p.key))];
    const held = list.filter((p) => p.to === undefined).reduce((n, p) => n + p.parts, 0);
    const shared: SharedWork = { ref, lead: (sorted[0] as Allocation).key, held, whole: w, members, ...(fundedAt ? { fundedAt } : {}) };
    for (const k of members) out[k] = shared;
  }
  return out;
}

export const leadOf = (shared: Record<string, SharedWork> | undefined, key: string): string => shared?.[key]?.lead ?? key;

// --- What Progress sees ---
// Rule: a collecting outcome has no allocation as far as Progress goes. A funded one starts the day it was funded, for every gift in it.
export function workAllocations(allocations: Allocation[], shared: Record<string, SharedWork> | undefined): Allocation[] {
  if (!shared) return allocations;
  return allocations.flatMap((p) => {
    const s = p.kind === "outcome" ? shared[p.key] : undefined;
    if (!s || s.ref !== p.outcomeRef) return [p];
    return s.fundedAt === undefined ? [] : [{ ...p, at: s.fundedAt }];
  });
}

// Rule: the steps recorded under the lead are shown for every gift of the outcome. Batch records are never copied.
export function workProgress<T extends Entry>(records: T[], shared: Record<string, SharedWork> | undefined): T[] {
  if (!shared) return records;
  const extra: T[] = [];
  for (const r of records) {
    const s = r.kind === "batch" ? undefined : shared[r.key];
    if (s && s.lead === r.key) for (const m of s.members) if (m !== r.key) extra.push({ ...r, key: m });
  }
  return extra.length === 0 ? records : [...records, ...extra];
}

// The same, from what the callers hold: the workflow of a gift gives the units of a whole outcome unless the benefit has its own number.
export function sharedFor(a: { allocations: Allocation[]; frameworks: FrameworkTemplate[]; frameworkOf: (key: string) => string; itemUnits?: Record<string, number> }): Record<string, SharedWork> {
  return sharedWork(a.allocations, (p) => unitsOfItem(a.itemUnits, p.itemId, a.frameworks.find((f) => f.id === a.frameworkOf(p.key))?.unitsPerBeneficiary ?? 1));
}

// Rule (DECISIONS 342): each donor's report says their gift helped fund an outcome together with others, and nothing about who the others are. Empty for a gift that is not shared work.
export function donorNote(shared: SharedWork | undefined): string {
  if (!shared) return "";
  const others = shared.members.length - 1;
  return others <= 0 ? "Your gift is part of a larger outcome that is funded by several gifts." : `Your gift helped fund this outcome together with ${others} other gift${others === 1 ? "" : "s"}.`;
}

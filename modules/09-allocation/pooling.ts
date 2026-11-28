/**
 * pooling.ts
 *
 * What it does: several gifts funding one outcome (DECISIONS 341). A pump or a house that costs more than one gift is one outcome that gifts join until it is whole. This finds the outcome a new gift should join, and says how far an outcome is funded.
 * Who calls it: allocation.ts (suggestAllocations, so Allocate and the automatic run follow the same rule), outcome-records.ts (the Outcomes list shows one line for the shared outcome with every donor). Depends on: the Allocation type only. Pure: no database, no screen, so it can be ported to Apex (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule: a gift smaller than a whole outcome (its units are fewer than the units that make the outcome whole) joins an open outcome of the same benefit, the same project and the same partner, if it fits in the units left. Otherwise it starts a new outcome.
 * - Rule: among the open outcomes that fit, the fullest is chosen first, so one outcome is finished before the next is started. A tie goes to the older.
 * - Rule: the units an outcome holds are those of the gifts whose allocation is still live. A gift that is cancelled or released stops counting, so the outcome opens again for others.
 * - Rule: an outcome is FUNDED when the live units reach the whole. Until then it is COLLECTING.
 * - Rule: a project can switch sharing off (`noShare`), and then each gift makes its own outcome as before. A gift that is already a whole outcome never shares.
 */

import type { Allocation } from "./allocation.js";

const isActive = (r: { to?: string }): boolean => r.to === undefined; // the same meaning as allocation.ts, kept here so the two files do not import each other

// --- Types ---
export interface Pool { ref: string; stockId?: string; held: number; whole: number }
export type PoolState = "collecting" | "funded";

// --- How far an outcome is funded ---
export const poolState = (held: number, whole: number): PoolState => (held >= whole ? "funded" : "collecting");

// The open outcomes of a partner, with the units they hold. Only live records count.
function pools(records: Allocation[], partnerOf: (key: string) => string, whole: number, itemId: string, giftProjectId: string, partnerId: string): Pool[] {
  const byRef = new Map<string, Allocation[]>();
  for (const r of records) if (r.kind === "outcome" && isActive(r) && r.outcomeRef !== "") byRef.set(r.outcomeRef, [...(byRef.get(r.outcomeRef) ?? []), r]);
  const out: Pool[] = [];
  for (const [ref, list] of byRef) {
    if (!list.every((x) => x.pooled === true)) continue; // an older outcome (one gift, one outcome) is never joined
    const first = list[0] as Allocation;
    if (first.itemId !== itemId || first.giftProjectId !== giftProjectId || partnerOf(first.key) !== partnerId) continue;
    const stock = list.find((x) => x.stockId !== undefined)?.stockId;
    out.push({ ref, ...(stock ? { stockId: stock } : {}), held: list.reduce((n, x) => n + x.parts, 0), whole });
  }
  return out;
}

// --- The outcome a gift should join ---
// `whole` is the units that make one whole outcome of the gift's benefit. Returns undefined when the gift starts a new outcome.
export function findPool(records: Allocation[], gift: { itemId: string; giftProjectId: string; partnerId: string; parts: number }, whole: number, partnerOf: (key: string) => string, sharing = true): Pool | undefined {
  if (!sharing || gift.parts >= whole) return undefined;
  return pools(records, partnerOf, whole, gift.itemId, gift.giftProjectId, gift.partnerId)
    .filter((p) => p.held + gift.parts <= whole)
    .sort((a, b) => b.held - a.held || a.ref.localeCompare(b.ref))[0];
}

// What the Allocate page says about a gift that joins an outcome.
export const joinWhy = (p: Pool, parts: number): string => `Joins ${p.ref}, which holds ${p.held} of ${p.whole} units. With this gift it holds ${p.held + parts}${p.held + parts >= p.whole ? " and is funded" : ""}.`;

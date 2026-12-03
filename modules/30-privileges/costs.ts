/**
 * costs.ts
 *
 * What it does: the "See partner costs and rates" privilege (DECISIONS 457). A person without it works with partners and never sees what they are paid: the agreements and their rates, the rate on a partner's benefit, and what partners spent beyond their work orders.
 * Who calls it: the server (modules/00-platform/outcomes-handler.ts: what is sent, which changes are refused, and keeping the saved rates when such a person saves a partner), the screens (to hide the fields), and catalogue.ts and role-sets.ts here.
 * Depends on: areas.ts. Pure: a person's permissions and a reply or a list of partners in, the trimmed reply or the protected list out.
 *
 * Rules:
 * - Rule: the server leaves the figures out of what it sends. Hiding a field on the screen is never the protection.
 * - Rule: a person who cannot see the rates cannot change them. Agreement changes are refused, and a partner they save keeps the rates it had.
 * - Rule: an older sign-in that carries no area of the work (one from the CRM, or the automatic work) sees costs as before, so nothing changes for the CRM until it sends areas.
 * - Rule: a role saved before this privilege existed holds it if it could view Partners and projects, so nobody loses sight of anything by its arrival (withCosts).
 * - Rule: prices on proposals are not covered here: they belong to the Proposals area, which is set on its own.
 */

import { areaPerm, hasAreas } from "./areas.js";

export const SEE_COSTS = "outcomes.see_costs";
type Row = Record<string, unknown>;
const COST_FIELDS = ["costPerUnit", "currency", "inclusive"] as const; // the money parts of a partner's terms for one benefit; its capacity and note are not money

// --- May this person see partner costs and rates? ---
export const canSeeCosts = (perms: string[]): boolean => !hasAreas(perms) || perms.includes(SEE_COSTS);

// --- A role saved before the privilege existed ---
export const SETS_WITH_COSTS = 9; // the mark written on saved sets since this privilege (role-sets.ts: `areas`)
export const isBeforeCosts = (mark: unknown): boolean => typeof mark !== "number" || mark < SETS_WITH_COSTS;
export const withCosts = (ids: string[]): string[] => (ids.includes(areaPerm("partners", "view")) && !ids.includes(SEE_COSTS) ? [...ids, SEE_COSTS] : ids);

// --- What is sent to a person who may not see them ---
const termsWithoutCosts = (terms: unknown): Row => Object.fromEntries(Object.entries((terms ?? {}) as Record<string, Row>).map(([id, t]) => [id, Object.fromEntries(Object.entries(t ?? {}).filter(([k]) => !(COST_FIELDS as readonly string[]).includes(k)))]));
export function withoutCosts<T extends Row>(body: T, perms: string[]): T {
  if (canSeeCosts(perms)) return body;
  const out: Row = { ...body };
  const emptied = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? { ...(v as object), records: [] } : v);
  if ("agreements" in out) out["agreements"] = emptied(out["agreements"]);
  if ("partnerCosts" in out) out["partnerCosts"] = Array.isArray(out["partnerCosts"]) ? [] : emptied(out["partnerCosts"]);
  if (Array.isArray(out["projects"])) out["projects"] = (out["projects"] as Row[]).map((p) => (p && p["benefitTerms"] ? { ...p, benefitTerms: termsWithoutCosts(p["benefitTerms"]) } : p));
  return out as T;
}

// --- Keeping the saved rates when such a person saves a partner ---
// Each partner keeps the money parts of its terms exactly as they were saved; what the person could see and change (capacity, note, everything else) is taken from what they sent.
export function keepCosts<P extends { id: string; benefitTerms?: Record<string, object> }>(saved: P[], next: P[]): P[] {
  const before = new Map(saved.map((p) => [p.id, (p.benefitTerms ?? {}) as Record<string, Row>]));
  return next.map((p) => {
    const old = before.get(p.id);
    if (!old) return p;
    const ids = new Set([...Object.keys(old), ...Object.keys(p.benefitTerms ?? {})]);
    const terms: Record<string, Row> = {};
    for (const id of ids) {
      const now = Object.fromEntries(Object.entries(((p.benefitTerms ?? {}) as Record<string, Row>)[id] ?? {}).filter(([k]) => !(COST_FIELDS as readonly string[]).includes(k)));
      const kept = Object.fromEntries(Object.entries(old[id] ?? {}).filter(([k]) => (COST_FIELDS as readonly string[]).includes(k)));
      const both = { ...now, ...kept };
      if (Object.keys(both).length > 0) terms[id] = both;
    }
    const { benefitTerms: _b, ...rest } = p;
    return (Object.keys(terms).length > 0 ? { ...rest, benefitTerms: terms } : rest) as P;
  });
}

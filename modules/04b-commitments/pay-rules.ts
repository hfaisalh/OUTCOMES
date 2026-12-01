/**
 * pay-rules.ts
 *
 * What it does: the numbers OUTCOMES uses to read payments, which an organisation can change on the Rules page (DECISIONS 391, 395).
 * Who calls it: the upload reader (modules/28-salesforce-import), the plan continuation rules (continuation.ts), the settings request and the Rules page. Depends on: nothing. Pure.
 * Data flow: what the organisation has saved (only what it changed) in; the full set of numbers in use, or the changed set, out.
 *
 * Rules:
 * - Rule: a number that was never changed is the usual one, so a new organisation needs no setup.
 * - Rule: a number is a whole number inside its limits. Anything else is refused, and a saved value outside them is ignored.
 * - Rule: setting a number back to the usual one forgets the change.
 */

export interface PayRules {
  orderDays: number; // an uploaded gift with the CRM's order number and a date this close is the same gift
  alikeDays: number; // without an order number: same item and price this close is held as a possible copy
  minGap: number; // monthly payments are at least this far apart
  maxGap: number; // and at most this far apart (a missed month or two)
  activeDays: number; // a plan read from payments is active if paid within this many days of the newest payment
  monthsHeld: number; // a single payment worth this many months is held for a person
  maxQuantity: number; // a larger quantity on one line is held as unusual
  joinParts: boolean; // parts collected on one day that add up to the monthly amount are one payment
  matchDays: number; // a new plan first paid within this many days of the missed payment may carry the old one on
  holdDays: number; // a cancelled plan keeps its place this many days past its expected payment
  stallGifts: boolean; // a gift late by more than the grace days is stalled, and every missed payment gets a reminder (DECISIONS 399)
  autoDonors: boolean; // a clear same-donor match is joined without asking (DECISIONS 405)
}
export type SavedPayRules = Partial<PayRules>;
export type NumberRule = Exclude<keyof PayRules, "joinParts" | "stallGifts" | "autoDonors">;

export const USUAL: PayRules = { orderDays: 7, alikeDays: 3, minGap: 20, maxGap: 95, activeDays: 45, monthsHeld: 3, maxQuantity: 24, joinParts: true, matchDays: 45, holdDays: 7, stallGifts: false, autoDonors: true };

// group: "upload" rules apply to files as they are read; "carry" rules apply to the gifts already saved.
export const NUMBER_RULES: { key: NumberRule; group: "upload" | "carry"; label: string; min: number; max: number }[] = [
  { key: "orderDays", group: "upload", label: "Same order number is the same gift, within this many days", min: 0, max: 30 },
  { key: "alikeDays", group: "upload", label: "Same item and price is a possible copy, within this many days", min: 0, max: 14 },
  { key: "minGap", group: "upload", label: "Monthly payments are at least this many days apart", min: 1, max: 31 },
  { key: "maxGap", group: "upload", label: "Monthly payments are at most this many days apart", min: 31, max: 200 },
  { key: "activeDays", group: "upload", label: "A plan is active if paid within this many days", min: 20, max: 200 },
  { key: "monthsHeld", group: "upload", label: "Hold a single payment worth this many months", min: 2, max: 24 },
  { key: "maxQuantity", group: "upload", label: "Hold a line with a quantity above", min: 1, max: 100 },
  { key: "matchDays", group: "carry", label: "A new plan may carry an old one on, within this many days of the missed payment", min: 7, max: 120 },
  { key: "holdDays", group: "carry", label: "A cancelled plan keeps its place this many days past its expected payment", min: 0, max: 60 },
];

const fits = (key: NumberRule, n: unknown): n is number => { const r = NUMBER_RULES.find((x) => x.key === key)!; return typeof n === "number" && Number.isInteger(n) && n >= r.min && n <= r.max; };

// The numbers in use now.
export function payRulesOf(saved: SavedPayRules | undefined): PayRules {
  const out: PayRules = { ...USUAL };
  for (const r of NUMBER_RULES) if (fits(r.key, saved?.[r.key])) out[r.key] = saved![r.key]!;
  if (typeof saved?.joinParts === "boolean") out.joinParts = saved.joinParts;
  if (typeof saved?.stallGifts === "boolean") out.stallGifts = saved.stallGifts;
  if (typeof saved?.autoDonors === "boolean") out.autoDonors = saved.autoDonors;
  return out;
}

// One change from the Rules page.
export function setPayRule(saved: SavedPayRules | undefined, key: string, value: unknown): { value: SavedPayRules } | { error: string } {
  const next: Record<string, unknown> = { ...saved };
  const rule = NUMBER_RULES.find((r) => r.key === key);
  if (key === "joinParts" || key === "stallGifts" || key === "autoDonors") {
    if (typeof value !== "boolean") return { error: "That setting is on or off." };
  } else if (!rule) return { error: "That setting is not known." };
  else if (!fits(rule.key, value)) return { error: `${rule.label}: a whole number from ${rule.min} to ${rule.max}.` };
  if (value === USUAL[key as keyof PayRules]) delete next[key];
  else next[key] = value;
  return { value: next as SavedPayRules };
}

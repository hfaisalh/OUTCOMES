/**
 * plan-totals.ts
 *
 * What it does: one figure for what a recurring gift has paid, whatever system each payment came through (DECISIONS 484): the payments held here
 * plus the ones found on the old website, with a payment that is in both counted once.
 * Who calls it: the gift window (app/gifts/gift-totals.ts). Depends on: nothing but the shapes. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a person sees one total and one start date. Where each payment came from is detail, kept for whoever asks.
 * - Rule: a payment held here and dated on or before the old site's last payment is the same payment, so it is counted once. (The old site's
 *   summary and the newer system both hold the month the plan was moved.)
 * - Rule: the CRM's own instalment number is never added to anything. It is only reported, because the CRM starts or keeps its own count.
 * - Rule: when the old site's history could belong to more than one plan (ambiguous), nothing from it is counted.
 */

export interface HeldPayment { paidDate: string; value: number; instalmentNumber: string; legacyUpload?: boolean; covers?: number }
export interface PriorSummary { match: string; count: number; first: string; last: string; total: number }

export interface PlanTotals {
  payments: number; // every payment the plan has made, counted once
  value: number; // their value, for reference only
  since: string; // the first payment's date, YYYY-MM-DD, "" when unknown
  held: number; // payments held here
  heldValue: number;
  earlier: number; // payments found on the old site
  earlierValue: number;
  both: number; // payments that are in both, counted once
  crmLatest: number; // the highest instalment number the CRM gives, 0 when none
  ambiguous: boolean; // earlier payments may exist but could not be matched
}

export function planTotals(payments: HeldPayment[], prior: PriorSummary | null | undefined): PlanTotals {
  const real = payments.filter((p) => p.legacyUpload !== true);
  const held = real.reduce((n, p) => n + (p.covers ?? 1), 0);
  const heldValue = real.reduce((t, p) => t + (Number.isFinite(p.value) ? p.value : 0), 0);
  const found = prior?.match === "found" && prior.count > 0 ? prior : null;
  const same = found ? real.filter((p) => p.paidDate.slice(0, 10) !== "" && p.paidDate.slice(0, 10) <= found.last) : [];
  // Never more in both than the old site holds.
  const both = Math.min(same.length, found?.count ?? 0);
  const bothValue = same.slice(0, both).reduce((t, p) => t + (Number.isFinite(p.value) ? p.value : 0), 0);
  const firstHeld = real.map((p) => p.paidDate.slice(0, 10)).filter((d) => d !== "").sort()[0] ?? "";
  const numbers = real.map((p) => Number(p.instalmentNumber)).filter((n) => Number.isInteger(n) && n > 0);
  return {
    payments: held + (found?.count ?? 0) - both,
    value: heldValue + (found?.total ?? 0) - bothValue,
    since: found && (firstHeld === "" || found.first < firstHeld) ? found.first : firstHeld,
    held, heldValue, earlier: found?.count ?? 0, earlierValue: found?.total ?? 0, both,
    crmLatest: numbers.length ? Math.max(...numbers) : 0,
    ambiguous: prior?.match === "ambiguous",
  };
}

// --- Numbers in words ---
/** A run of numbers said shortly: 5, 6, 7, 9 becomes "5 to 7, 9". */
export function ranges(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b), out: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === (sorted[j] as number) + 1) j++;
    out.push(j === i ? String(sorted[i]) : j === i + 1 ? `${sorted[i]}, ${sorted[j]}` : `${sorted[i]} to ${sorted[j]}`);
    i = j;
  }
  return out.join(", ");
}

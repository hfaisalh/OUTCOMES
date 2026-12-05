/**
 * gift-totals.ts
 *
 * What it does: the Paid and Value figures at the top of a gift's window, as one truth (DECISIONS 484): every payment the plan has made, wherever it
 * came from, with where they came from behind an info button. Also the running number of each payment in the whole plan.
 * Who calls it: app/gifts/gift-detail.ts and gift-payments.ts. Depends on: the plan totals rule (modules/04b-commitments/plan-totals.ts), dates, money and the info button.
 * Data flow: a gift row in, HTML text out. Pure.
 *
 * Rules:
 * - Rule: the big figure is the whole plan. "11 held here, 27 on the old website, 1 in both" is the explanation, not the headline.
 * - Rule: where nothing was found on the old site but the CRM's own number starts above 1, the CRM's number is the best count there is, and the note says so.
 * - Rule: the CRM's instalment number is shown as the CRM's, never mixed with ours.
 */

import { planTotals, type PlanTotals } from "../../modules/04b-commitments/plan-totals";
import type { GiftRow } from "../../modules/04b-commitments/gifts";
import { shortDate } from "../shared/dates";
import { info } from "../shared/info";
import { lineValue } from "../../modules/01c-crm-connector/work-orders";
import { currencyOf, money } from "./gift-money";

const s = (n: number): string => (n === 1 ? "" : "s");

// --- The figures ---
export interface GiftTotals extends PlanTotals { byCrmCount: number; mixed: boolean; first: number }

export function giftTotals(g: GiftRow): GiftTotals {
  const prior = [...g.payments].reverse().map((w) => w.prior).find((x) => x !== undefined) ?? null;
  const t = planTotals(g.payments.map((w) => ({ paidDate: w.paidDate, value: Number.isFinite(lineValue(w)) ? lineValue(w) : 0, instalmentNumber: w.instalmentNumber, ...(w.legacyUpload ? { legacyUpload: true } : {}), ...(w.covers ? { covers: w.covers } : {}) })), prior);
  const real = g.payments.filter((w) => w.legacyUpload !== true);
  const nums = real.map((w) => Number(w.instalmentNumber)).filter((n) => Number.isInteger(n) && n > 0);
  const first = nums.length ? Math.min(...nums) : 0;
  // Payments numbered by more than one system (Salesforce, then the CRM; or a plan joined to an earlier one).
  const mixed = new Set(real.map((w) => (w.source ? `src:${w.source}` : `crm:${w.crmSubscriptionId ?? ""}`))).size > 1; // the same runs the missing-instalment check uses
  // Nothing found on the old site, one system's numbering, starting above 1: the CRM's own count stands in for the earlier payments.
  const byCrmCount = t.earlier === 0 && !t.ambiguous && !mixed && first > 1 ? first - 1 : 0;
  return { ...t, payments: t.payments + byCrmCount, byCrmCount, mixed, first };
}

/** The running number of each real payment in the whole plan, by its key. Empty when the CRM's own numbers already say it. */
export function runningNumbers(g: GiftRow): Map<string, number> {
  const t = giftTotals(g), out = new Map<string, number>();
  if (t.earlier === 0 && !t.mixed) return out;
  let n = t.earlier - t.both;
  for (const w of g.payments) if (w.legacyUpload !== true) { n += 1; out.set(w.key, n); n += (w.covers ?? 1) - 1; }
  return out;
}

// --- The cells ---
export function paidCell(g: GiftRow, infinity: string): string {
  if (g.kind !== "recurring" && g.kind !== "unlinked") return g.periodCount > 0 ? `covers ${g.periodCount} month${s(g.periodCount)}` : "";
  const t = giftTotals(g), carried = g.payments.some((w) => w.carriedOver === true);
  const parts: string[] = [];
  if (t.earlier > 0) {
    const prior = [...g.payments].reverse().map((w) => w.prior).find((x) => x !== undefined);
    parts.push(`<b>${t.earlier}</b> paid on the old website${prior ? ` (${shortDate(prior.first)} to ${shortDate(prior.last)})` : ""}.`, `<b>${t.held}</b> held here, listed under Payments.`);
    if (t.both > 0) parts.push(`<b>${t.both}</b> of them ${t.both === 1 ? "is" : "are"} in both, counted once.`);
  } else if (t.byCrmCount > 0) parts.push(`<b>${t.held}</b> held here. The CRM numbers the first of them ${t.first}, so <b>${t.byCrmCount}</b> earlier payment${s(t.byCrmCount)} ${carried ? "were made on the old website" : "are not in our data"}. They are counted from the CRM's number.`);
  if (t.ambiguous) parts.push("Earlier payments may be on the old website, but this donor has another plan of the same amount, so they are not matched or counted.");
  if (t.crmLatest > 0 && t.crmLatest !== t.payments && (t.earlier > 0 || t.mixed)) parts.push(`The CRM numbers the latest payment ${t.crmLatest}. It keeps its own count, which is not used for this total.`);
  const bar = g.planned ? `<div class="bar"><span style="width:${Math.min(100, Math.round((g.paid / g.planned) * 100))}%"></span></div>` : "";
  const figure = g.planned ? `${g.paid} of ${g.planned}` : `${t.payments} <span class="gt-unit">payment${s(t.payments)}</span>`;
  const sub = g.planned ? (t.payments !== g.paid ? `${t.payments} in all` : "") : t.payments !== t.held && t.since ? `since ${shortDate(t.since)}` : `of ${infinity}`;
  return `<span class="gt-fig">${figure}${info(parts.map((p) => `<span class="info-l">${p}</span>`).join(""), "these payments")}</span>${sub ? `<div class="muted gt-sub">${sub}</div>` : ""}${bar}`;
}

export function valueCell(g: GiftRow): string {
  const t = giftTotals(g), cur = currencyOf(g);
  const note = t.earlier > 0 ? [`<b>${money(t.heldValue, cur)}</b> held here.`, `<b>${money(t.earlierValue, cur)}</b> on the old website.`, ...(t.both > 0 ? [`The payment${s(t.both)} in both ${t.both === 1 ? "is" : "are"} counted once.`] : []), "For reference only. AMAL Platform does not manage money."].map((p) => `<span class="info-l">${p}</span>`).join("") : "";
  return `<span class="gt-fig">${money(t.value, cur)}${info(note, "this value")}</span>`;
}

/** The line above the payments list, so the list and the total at the top are seen to agree. */
export function paymentsHeading(g: GiftRow): string {
  const t = giftTotals(g), listed = g.payments.length;
  if (t.earlier === 0 && t.byCrmCount === 0) return `<h3>Payments (${listed})</h3>`;
  const before = t.earlier > 0 ? t.earlier - t.both : t.byCrmCount;
  return `<h3>Payments held here (${listed}) <span class="muted gt-more">and ${before} earlier, ${t.payments} in all</span></h3>`;
}

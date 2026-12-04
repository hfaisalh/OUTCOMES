/**
 * gift-payments.ts
 *
 * What it does: the plan and payments parts of a gift row: the units from the framework's rule for how an instalment counts (DECISIONS 52, 58), the units picture, the months a payment pays for (DECISIONS 118) and the table of payments inside a gift.
 * Who calls it: app/gifts/gifts-page.ts and gift-detail.ts.
 * Depends on: app/gifts/gift-money.ts and the rules in modules/04b-commitments and 02-project-rules.
 */

import { lineValue, partsOf, periodsOf, sentPartsOf, type WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { shortDate } from "../shared/dates";
import { plusMonths } from "../../modules/04b-commitments/catch-up";
import { type Commitment } from "../../modules/04b-commitments/commitments";
import { type GiftRow } from "../../modules/04b-commitments/gifts";
import { allocationShape, unitsForCommitment } from "../../modules/02-project-rules/categories";
import { esc, workflowPicker, type View } from "../shared/pages";
import { num, money } from "./gift-money";
import { countText, SYMBOL } from "./gift-cells";
import { runningNumbers } from "./gift-totals";

// Units, from the framework's rule for how an instalment counts (DECISIONS 52, 58). No rule set, no guess.
function unitsCell(g: GiftRow, v: View): string {
  const c: Commitment | undefined = g.commitment;
  if (!c) return "";
  const fw = (v.frameworks ?? []).find((x) => x.id === c.frameworkId);
  if (fw === undefined) return `<span class="muted">No workflow chosen for this item</span>`;
  const rule = fw.instalment;
  if (rule === undefined) return `<span class="muted">Set how an instalment counts in the workflow ${esc(fw.name)}</span>`;
  const u = unitsForCommitment(rule, { parts: c.partsPerInstalment, paid: c.paid, planned: c.planned });
  if (rule === "share_of_whole") return u.target === null ? `<span class="muted">Count unknown</span>` : `${num(u.units)} of ${num(u.target)}${u.complete ? ` <span class="pill ready">Complete, can be delivered</span>` : c.planned ? ` <span class="muted">(${c.paid} of ${c.planned} instalments paid, ${Math.round((100 * u.units) / u.target)}% of the whole item)</span>` : ` <span class="muted">(whole item not paid yet)</span>`}`;
  // Who the units go to: whole beneficiaries (dedicated) and a shared remainder, from the framework's units per beneficiary.
  const shape = allocationShape(c.partsPerInstalment, fw.unitsPerBeneficiary);
  const who = fw.unitsPerBeneficiary <= 1 ? "" : shape.dedicated > 0 ? `<div class="muted">${shape.dedicated} dedicated ${esc(fw.unit || "beneficiary")}${shape.dedicated === 1 ? "" : "s"}${shape.shared ? ` and ${shape.shared} shared part${shape.shared === 1 ? "" : "s"}` : ""} each month</div>` : `<div class="muted">${shape.shared} of ${fw.unitsPerBeneficiary} parts: shared with other donors</div>`;
  return `${num(u.units)}${u.target === null ? "" : ` of ${num(u.target)}`} <span class="muted">${c.partsPerInstalment === 1 ? "month" : "part-months"}</span>${who}`;
}

// Units as a row of small pies (DECISIONS 85): one pie for each instalment of the plan, coloured by what has happened to it.
// pale green = paid before these records (on the old site), green = paid, blue = filled by a catch-up payment, orange = upcoming (expected, this month or later), red = missed, grey = a slice that is not this gift's.
// Each pie has a slice for each part of a beneficiary and the gift's own parts are coloured. How the parts are shared out belongs to Allocation, not here.
export function unitsVisual(g: GiftRow, v: View): string {
  const c = g.commitment;
  const fw = c ? (v.frameworks ?? []).find((x) => x.id === c.frameworkId) : undefined;
  if (!c || !fw || fw.instalment === undefined) return unitsCell(g, v);
  // Rule: a gift whose instalments are shares of one whole item (a pump paid in 10) shows one pie for each instalment, the same green to orange as any plan, with the count under it.
  const shares = fw.instalment === "share_of_whole";
  const now = (v.today ?? "2026-01-01").slice(0, 7);
  const slots = shares ? 1 : Math.max(1, fw.unitsPerBeneficiary);
  const held = shares ? 1 : Math.min(slots, Math.max(1, c.partsPerInstalment));
  const start = c.paidMonths[0] ?? now;
  // Rule (DECISIONS 410): a plan whose payments carry their instalment numbers is drawn by number, so square 9 is instalment 9. The squares before the first one held were paid before
  // these records begin (on the old site, when it was carried over), so they are never shown as missed. Without numbers, the squares run month by month from the first payment, as before.
  const numbers = new Set(c.numbers), first = c.numbers[0] ?? 1, last = c.numbers[c.numbers.length - 1] ?? 0;
  // Only when the plan starts late and its numbers are one run (a plan carried on under a new number counts again from 1, DECISIONS 397).
  const byNumber = first > 1 && numbers.size === c.numbers.length;
  const before = byNumber ? first - 1 : 0;
  const count = Math.min(24, c.planned ?? Math.max(12, before + c.paid + 3));
  // Rule: a paused or cancelled plan expects nothing after its last payment, and nor does a completed one.
  const stopped = g.planStatus === "paused" || g.planStatus === "cancelled" || g.planStatus === "completed";
  const paid = new Set(c.paidMonths), caught = new Set(c.catchUpMonths);
  const oldSite = c.carriedOver || c.prior !== null || c.legacyOpening;
  const pie = (cls: string, tip: string): string => {
    used.add(cls);
    // Rule (decision 201): one unit means a rounded square, not a pie.
    if (slots === 1) return `<svg class="upie" viewBox="0 0 36 36" width="22" height="22" role="img" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect class="sq ${cls}" x="3" y="3" width="30" height="30" rx="9"/></svg>`;
    const R = 14, C = 2 * Math.PI * R, len = C / slots;
    const arcs = Array.from({ length: slots }, (_, i) => `<circle class="seg ${i < held ? cls : "f"}" cx="18" cy="18" r="${R}" fill="none" stroke-width="9" stroke-dasharray="${slots === 1 ? C : Math.max(len - 2, 0.5)} ${C}" stroke-dashoffset="${-i * len}" transform="rotate(-90 18 18)"/>`).join("");
    return `<svg class="upie" viewBox="0 0 36 36" width="22" height="22" role="img" aria-label="${esc(tip)}"><title>${esc(tip)}</title>${arcs}</svg>`;
  };
  const used = new Set<string>();
  const pies = Array.from({ length: count }, (_, i) => {
    const m = plusMonths(start, i - before);
    if (i < before) return pie("o", `Instalment ${i + 1}: paid before these records${oldSite ? ", on the old site" : ""}`);
    if (caught.has(m)) return pie("c", `Instalment ${i + 1}, ${m}: filled by a catch-up payment`);
    if (byNumber ? numbers.has(i + 1) : paid.has(m)) return pie("p", `Instalment ${i + 1}, ${m}: paid`);
    // Rule: while a plan is paused, cancelled or completed, the months after the last payment are not expected, so they are not missed.
    if (stopped && (byNumber ? i + 1 > last : m > (c.paidMonths[c.paidMonths.length - 1] ?? ""))) return pie("u", `Instalment ${i + 1}: plan ${g.planStatus}, nothing expected`);
    if (m < now) return pie("m", `Instalment ${i + 1}, ${m}: missed`);
    // Rule (DECISIONS 85, as in the Allocation month view): orange is expected. A month not paid yet, this month or later, is expected.
    return pie("e", `Instalment ${i + 1}, ${m}: ${m === now ? "due this month" : "upcoming"}`);
  }).join("");
  // Rule: the key names only the colours that appear, so a pump with no missed instalment does not explain red.
  const names: [string, string][] = [["o", oldSite ? "paid on the old site" : "paid before these records"], ["p", "paid"], ["c", "catch-up"], ["e", "upcoming"], ["m", "missed"], ["u", "nothing expected"], ["f", "not this gift\u2019s units"]];
  const key = `<div class="ukey muted">${names.filter(([k]) => used.has(k)).map(([k, n]) => `<i class="${k}"></i>${n}`).join(" ")}</div>`;
  return `<div class="upies">${pies}</div>${key}${shares ? `<div class="muted small">${unitsCell(g, v)}</div>` : ""}`;
}

// A small calendar icon on a payment opens a choice of how many months it pays for, with a tick to save and an undo to go back (DECISIONS 118). It is out of the way
// until needed, since most payments pay for one month.
const ICON_CAL = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/></svg>`;
const ICON_TICK = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
const ICON_UNDO = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg>`;
function monthsControl(w: WorkOrder): string {
  if (w.legacyUpload || (w.status !== "unrouted" && w.status !== "ready")) return "";
  // A one-off payment says how many months it covers (a year paid at once is 12). A subscription payment says how many instalments it pays for (a catch-up) (DECISIONS 126).
  const oneOff = w.subscriptionId === "" && w.instalmentCount === "";
  const cur = oneOff ? periodsOf(w) : w.covers ?? 1;
  const choices = oneOff ? [...new Set([1, 2, 3, 6, 12, 18, 24, cur])].sort((x, y) => x - y) : [1, 2, 3, 4];
  const undo = oneOff ? (w.periodsFixed !== undefined ? `<button class="iconact" data-periods-set="${esc(w.key)}" data-n="0" title="Back to what the CRM says" aria-label="Back to what the CRM says">${ICON_UNDO}</button>` : "") : (cur > 1 ? `<button class="iconact" data-covers-set="${esc(w.key)}" data-n="1" title="Back to one month" aria-label="Back to one month">${ICON_UNDO}</button>` : "");
  const title = oneOff ? "Months this one payment pays for" : "Months this payment pays for";
  return `<details class="mo"><summary class="iconact sm" title="${title}" aria-label="${title}">${ICON_CAL}</summary>
    <div class="mo-pop"><select id="pm-select-${esc(w.key)}" aria-label="${title}">${choices.map((n) => `<option value="${n}"${cur === n ? " selected" : ""}>${n} month${n === 1 ? "" : "s"}</option>`).join("")}</select>
      <button class="iconact ok" data-${oneOff ? "periods" : "months"}-save="${esc(w.key)}" title="Save" aria-label="Save the months">${ICON_TICK}</button>${undo}</div></details>`;
}

// The payments of a gift (DECISIONS 120): one line each, with icons and only what matters. A green circle is ready, a hand is a manual or custom amount,
// the archive box is a legacy record, and small icon buttons change the months or exclude. The line number is in the tooltip of the reference.
const ICON_X = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/></svg>`;
const ICON_ARCHIVE = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="4.5" rx="1.5"/><path d="M5 9v9.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/></svg>`;
export function paymentsTable(g: GiftRow, v: View): string {
  const reviewKeys = new Set(v.review.map((r) => r.key));
  const running = runningNumbers(g); // Rule (DECISIONS 484): where payments came through more than one system, each is numbered in the whole plan
  const row = (w: WorkOrder): string => {
    const state = w.status === "excluded" ? `<span class="gi off" title="Excluded${w.exclusion ? `: ${esc(w.exclusion.reason)}` : ""}">${SYMBOL.excluded}</span>`
      : w.status === "unrouted" ? `<span class="gi warn" title="Unrouted: choose its workflow">${SYMBOL.unrouted}</span>`
      : `<span class="dotok" role="img" title="Ready" aria-label="Ready"></span>`;
    const hand = w.legacyUpload ? "" : w.partsFixed !== undefined ? `<span class="gi manual" title="Units set manually. The CRM says ${sentPartsOf(w)}.">${SYMBOL.manual}</span>` : w.partsManual !== undefined ? `<span class="gi manual" title="${esc(w.partsManual)}">${SYMBOL.manual}</span>` : "";
    const legacy = w.legacyUpload ? `<span class="legacyico" title="Uploaded from the old system. This date is the day it was loaded, not the day it was paid.">${ICON_ARCHIVE}</span>` : "";
    const inst = w.instalmentNumber === "" ? `<span class="muted">one-off${periodsOf(w) > 1 ? ` \u00B7 ${periodsOf(w)} months` : ""}</span>` : (running.has(w.key) ? `<span title="Payment ${running.get(w.key)} of the whole plan. Its own system numbers it ${esc(w.instalmentNumber)}.">${running.get(w.key)} <span class="muted">of ${countText(w.instalmentCount)}</span></span>` : `${esc(w.instalmentNumber)} of ${countText(w.instalmentCount)}`);
    const catchUp = w.covers && w.covers > 1 ? ` <span class="pill blue" title="One payment that pays for ${w.covers} months. The months it fills are blue in the circles.">\u00D7${w.covers} months</span>` : "";
    // Each button has its own narrow column, so they line up row after row (DECISIONS 123).
    const restorable = w.status === "excluded";
    const editable = w.status === "unrouted" || w.status === "ready";
    const monthsCell = editable ? monthsControl(w) : "";
    const lastCell = restorable ? `<button class="iconact" data-excl="${esc(w.key)}" data-excl-action="restore" title="Restore" aria-label="Restore">${ICON_UNDO}</button>`
      : editable ? `<button class="iconact" data-excl="${esc(w.key)}" data-excl-action="exclude" title="Exclude this payment" aria-label="Exclude this payment">${ICON_X}</button>` : "";
    return `<tr class="pay"><td class="c">${state}${reviewKeys.has(w.key) ? ` <span class="gi warn" title="Held for review">${SYMBOL.review}</span>` : ""}</td>
      <td title="Line ${esc(w.key)}">${esc(w.transactionRef) || `<span class="muted">no reference</span>`}${w.status === "unrouted" ? ` ${workflowPicker(v, w.itemId)}` : ""}</td>
      <td class="date" title="${esc(w.paidDate.slice(0, 10))}"><span class="cellstart">${esc(shortDate(w.paidDate))}${legacy}</span></td>
      <td>${inst}${catchUp}</td>
      <td class="num"><span class="cellend">${w.legacyUpload ? `<span class="muted">\u2013</span>` : partsOf(w)}${hand}</span></td>
      <td class="num">${money(lineValue(w), w.currency)}</td>
      <td class="actcol"><div class="actbox">${monthsCell}</div></td>
      <td class="actcol"><div class="actbox">${lastCell}</div></td></tr>`;
  };
  return `<div class="paywrap"><table class="subtable"><thead><tr><th class="c"><span class="sr-only">Symbol</span></th><th>Reference</th><th>Paid</th><th>Payment</th><th class="num">Units</th><th class="num">Value</th><th class="actcol"><span class="sr-only">Actions</span></th><th class="actcol"><span class="sr-only">Actions</span></th></tr></thead><tbody>${g.payments.map(row).join("")}</tbody></table></div>`;
}

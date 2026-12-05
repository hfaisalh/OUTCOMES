/**
 * salesforce-diagnostics.ts
 *
 * What it does: the lines an upload did not load, as tabs by reason (DECISIONS 465). Each tab has its count, what the reason means, what to do about it, and its lines.
 * Who calls it: app/setup/salesforce-card.ts. Depends on: the preset's result and its words. Pure: it returns HTML text.
 * Data flow: the upload's result and the tab the person chose -> a tab strip and one table.
 *
 * UX: a tablist of buttons (arrow keys move between them, handled with the card's other events). Only the chosen tab's lines are drawn,
 * so a long list never has to be scrolled past. The first tab with lines is chosen when none is.
 */

import { LEFT_OUT_WORDS, type LeftOut, type SfResult } from "../../modules/28-salesforce-import/adapter";
import { esc } from "../shared/pages";

// --- Words ---

export const SHOWN = 100;
const SHORT: Partial<Record<LeftOut, string>> = {
  unknownBenefit: "New benefit", mayBelongToPlan: "May belong to a plan", severalMonths: "Several months", looksFromCrm: "Looks like a CRM gift", websiteNotInCrm: "Website gift not in the CRM",
  notPaid: "Not paid", futureDate: "Future or no date", noDonor: "No donor number", badQuantity: "Unusual quantity",
};
// What a person can do about each reason, in one sentence.
const TO_DO: Partial<Record<LeftOut, string>> = {
  unknownBenefit: "In the table above, choose the CRM item each new benefit becomes, or Not for AMAL Platform. The answer is remembered.",
  mayBelongToPlan: "The donor already has a plan for this benefit. Tick \"Also load the unsure sponsorship payments\" above only if these are separate one-off gifts.",
  severalMonths: "One payment worth three months or more. Decide how many months it covers before loading it.",
  looksFromCrm: "Same item, price and date as a gift the CRM files brought. Tick the box above only if they are different gifts.",
  websiteNotInCrm: "A website gift the CRM files do not hold. Check why the CRM lacks it before loading it from here.",
  notPaid: "Unpaid, refunded or written off in Salesforce. Nothing to do.",
  futureDate: "Dated in the future, or with no date. Correct the date in Salesforce.",
  noDonor: "No donor number in Salesforce. Add it there.",
  badQuantity: "The quantity is a share of one or unusually large. Correct it in Salesforce.",
};
const day = (d: string): string => d.replace(/^(\d{2}\/\d{2}\/)\d{2}(\d{2}).*/, "$1$2"); // the file's dd/mm/yyyy, shown as DD/MM/YY
const n = (x: number): string => x.toLocaleString("en-GB");

// --- The tabs ---

// Rule: a reason a person must act on comes first, then the rest by how many lines they hold.
const ACT_FIRST: LeftOut[] = ["unknownBenefit", "mayBelongToPlan", "severalMonths", "looksFromCrm", "websiteNotInCrm"];
const rank = (k: LeftOut): number => (ACT_FIRST.includes(k) ? ACT_FIRST.indexOf(k) : ACT_FIRST.length);

/** The reasons that have lines to look at: those needing a decision first, then most lines first. */
export const diagnosticTabs = (r: SfResult): LeftOut[] => {
  const count = new Map<LeftOut, number>();
  for (const h of r.held) count.set(h.reason, (count.get(h.reason) ?? 0) + 1);
  return [...count].sort((a, b) => rank(a[0]) - rank(b[0]) || b[1] - a[1]).map(([k]) => k);
};

export function diagnostics(r: SfResult, chosen: string): string {
  const tabs = diagnosticTabs(r);
  if (tabs.length === 0) return "";
  const tab = (tabs.includes(chosen as LeftOut) ? chosen : tabs[0]) as LeftOut;
  const lines = r.held.filter((h) => h.reason === tab);
  const strip = tabs.map((k) => `<button type="button" role="tab" class="${k === tab ? "on" : ""}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-sf-tab="${k}">${esc(SHORT[k] ?? LEFT_OUT_WORDS[k])} <span class="cnt">${n(r.held.filter((h) => h.reason === k).length)}</span></button>`).join("");
  const rows = lines.slice(0, SHOWN).map((h) => `<tr><td>${esc(h.ref)}</td><td>${esc(day(h.date))}</td><td>${esc(h.donor)}</td><td>${esc(h.benefit)}</td><td class="num">${esc(h.quantity)}</td></tr>`).join("");
  return `<section class="sf-diag" aria-label="Lines not loaded"><h3>Lines not loaded, by reason</h3>
    <div class="tabs sf-tabs" role="tablist" aria-label="Reasons">${strip}</div>
    <div role="tabpanel"><p><b>${esc(LEFT_OUT_WORDS[tab])}.</b> ${esc(TO_DO[tab] ?? "")}</p>
    <div class="tablewrap"><table><thead><tr><th>Line</th><th>Date</th><th>Donor</th><th>Benefit</th><th class="num">Quantity</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${lines.length > SHOWN ? `<p class="muted">The first ${SHOWN} of ${n(lines.length)} are shown.</p>` : ""}</div></section>`;
}

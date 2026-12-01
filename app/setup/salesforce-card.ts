/**
 * salesforce-card.ts
 *
 * What it does: the "Salesforce files" card of the Upload files page (DECISIONS 386): choose the files, check them, see what will load and why the rest will not, set what each benefit becomes (drag or choose), confirm same donors (before the first load; afterwards find them with the CRM files, DECISIONS 403), then load or take the upload out.
 * Who calls it: app/draw/page-body.ts. Depends on: the preset's result types and the shared page helpers. Pure: values in, HTML out.
 * Data flow: the screen's state in, HTML out. Clicks, changes and drops are handled in app/events/salesforce-events.ts.
 */

import { LEFT_OUT_WORDS, type LeftOut, type SfResult } from "../../modules/28-salesforce-import/adapter";
import { itemLabel } from "../../modules/28-salesforce-import/matching";
import { esc, metric } from "../shared/pages";
import { introHtml } from "../shared/intro";
import { donorFinderSection, type FinderUi } from "./donor-finder-section";

export interface SfUi {
  from: string;
  includeWebsite: boolean;
  includeLookalikes: boolean;
  includeUnsure: boolean;
  names: string[];
  problems: string[];
  result: SfResult | null;
  benefitAs: Record<string, string>;
  sameDonors: string[];
  busy: string;
  note: string;
  saved: number; // Salesforce lines already in the saved data
  finder?: FinderUi; // finding the same donors, once gifts are saved (DECISIONS 403)
}

export const SHOWN = 100;
const day = (d: string): string => d.replace(/^(\d{2}\/\d{2}\/)\d{2}(\d{2}).*/, "$1$2"); // the file's dd/mm/yyyy, shown as DD/MM/YY
const n = (x: number): string => x.toLocaleString("en-GB");

function benefitTable(r: SfResult): string {
  const rows = r.benefits.map((b) => {
    const own = `<option value="new"${b.chosen === "new" ? " selected" : ""}>${r.hasCatalogue ? "Not in the CRM: make a new item" : `A new item: ${esc(b.benefit)}`}</option>`;
    const options = `${b.chosen === "" ? '<option value="" selected>Choose the CRM item</option>' : ""}${r.items.map((i) => `<option value="${esc(i.id)}"${b.chosen === i.id ? " selected" : ""}>${esc(itemLabel(i, r.items))}</option>`).join("")}${own}`;
    return `<tr data-sf-drop="${esc(b.benefit)}"><td>${esc(b.benefit)}${b.chosen === "" ? ' <span class="pill review">Choose</span>' : ""}</td><td class="num">${n(b.lines)}</td><td class="num">${n(b.recurring)}</td><td><select aria-label="What ${esc(b.benefit)} becomes" data-sf-benefit="${esc(b.benefit)}">${options}</select></td></tr>`;
  }).join("");
  const chips = r.items.map((i) => `<span class="chip" draggable="true" data-sf-item="${esc(i.id)}">${esc(itemLabel(i, r.items))}</span>`).join("");
  return `<h3>What each benefit becomes</h3>
    <p class="muted">A benefit with the same name as a CRM item uses that item. Drag a CRM item onto a row, or choose from its list.</p>
    ${r.hasCatalogue ? "" : `<div class="note warnnote" role="status">Only items that already have gifts are listed. To see every CRM item, upload the CRM files again with the Catalogue items file.</div>`}
    ${chips ? `<div class="sf-chips" aria-label="CRM items you can drag">${chips}</div>` : `<p class="muted">No CRM items yet.</p>`}
    <div class="tablewrap"><table><thead><tr><th>Salesforce benefit</th><th class="num">Gifts</th><th class="num">Recurring</th><th>Becomes</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function leftOutTable(r: SfResult): string {
  const rows = (Object.keys(r.leftOut) as LeftOut[]).filter((k) => r.leftOut[k] > 0).map((k) => `<tr><td>${LEFT_OUT_WORDS[k]}</td><td class="num">${n(r.leftOut[k])}</td></tr>`).join("");
  const total = Object.values(r.leftOut).reduce((a, b) => a + b, 0);
  return `<section><h3>Why lines are left out</h3><div class="tablewrap"><table><thead><tr><th>Reason</th><th class="num">Lines</th></tr></thead><tbody>${rows}<tr><td><b>Left out</b></td><td class="num"><b>${n(total)}</b></td></tr></tbody></table></div>
    <p class="muted">${n(r.read)} read = ${n(r.rows.length)} to load + ${n(total)} left out.</p></section>`;
}

function checksList(r: SfResult, ui: SfUi): string {
  return `<section><h3>Worth knowing</h3><ul class="sf-know">
    <li><b>${n(r.linkedDonors)}</b> donors matched to their CRM number through website orders.</li>
    <li><b>${n(r.plans.active)}</b> recurring sponsorships look active and <b>${n(r.plans.stopped)}</b> stopped (no payment in 45 days).</li>
    <li><b>${n(r.alreadySaved)}</b> of the lines to load are already saved and will not be added again.</li></ul>
    <label class="sf-check"><input type="checkbox" data-sf-website${ui.includeWebsite ? " checked" : ""}> Also load website gifts that the CRM files do not have</label>
    ${r.lookalikes > 0 ? `<label class="sf-check"><input type="checkbox" data-sf-lookalikes${ui.includeLookalikes ? " checked" : ""}> Also load the ${n(r.lookalikes)} that look like gifts the CRM already brought (same item, price and date, same donor or name)</label>` : ""}
    ${r.unsure > 0 ? `<label class="sf-check"><input type="checkbox" data-sf-unsure${ui.includeUnsure ? " checked" : ""}> Also load the ${n(r.unsure)} unsure sponsorship payments as one-off gifts (each would be given its own beneficiary)</label>` : ""}</section>`;
}

function donorList(r: SfResult, ui: SfUi): string {
  if (r.likelySame.length === 0) return "";
  const rows = r.likelySame.slice(0, SHOWN).map((s) => `<li><label class="sf-check"><input type="checkbox" data-sf-donor="${esc(s.donorNo)}"${ui.sameDonors.includes(s.donorNo) ? " checked" : ""}> ${esc(s.name)} <span class="muted">Salesforce ${esc(s.donorNo)}, CRM ${esc(s.crmId)} (${esc(s.crmName)})</span></label></li>`).join("");
  return `<details data-sf-keep="donors"><summary>${n(r.likelySame.length)} donors may be the same person. Tick the ones you are sure of.</summary><ul class="sf-donors">${rows}</ul>${r.likelySame.length > SHOWN ? `<p class="muted">The first ${SHOWN} are shown.</p>` : ""}</details>`;
}

function heldList(r: SfResult): string {
  if (r.held.length === 0) return "";
  const rows = r.held.slice(0, SHOWN).map((h) => `<tr><td>${esc(h.ref)}</td><td>${esc(day(h.date))}</td><td>${esc(h.donor)}</td><td>${esc(h.benefit)}</td><td class="num">${esc(h.quantity)}</td><td>${LEFT_OUT_WORDS[h.reason]}</td></tr>`).join("");
  return `<details data-sf-keep="held"><summary>${n(r.held.length)} lines to check (not loaded)</summary><div class="tablewrap"><table><thead><tr><th>Line</th><th>Date</th><th>Donor</th><th>Benefit</th><th class="num">Quantity</th><th>Why not loaded</th></tr></thead><tbody>${rows}</tbody></table></div>${r.held.length > SHOWN ? `<p class="muted">The first ${SHOWN} are shown.</p>` : ""}</details>`;
}

function preview(r: SfResult, ui: SfUi): string {
  const warn = [
    r.items.length === 0 ? "No CRM gifts are saved yet. Upload the CRM files first, or gifts cannot be compared." : "",
    r.crmWithoutOrderNo > 0 ? `${n(r.crmWithoutOrderNo)} CRM gifts have no order number saved, so a copy of them here would not be recognised. Upload the CRM files again first, with the Order No column ticked in Donation lines.` : "",
  ].filter(Boolean).map((w) => `<div class="note warnnote" role="alert">${esc(w)}</div>`).join("");
  return `${warn}
    <div class="metrics">${metric(n(r.read), "Lines read")}${metric(n(r.rows.length), "Gifts to load")}${metric(n(r.leftOut.fromCrm), "Already from the CRM")}${metric(n(r.held.length), "To check", r.held.length ? "warn" : "")}</div>
    <div class="sf-grid">${leftOutTable(r)}${checksList(r, ui)}</div>
    ${benefitTable(r)}
    ${ui.saved > 0 ? donorFinderSection(ui.finder ?? { names: [], problems: [], found: null, busy: "" }) : donorList(r, ui)}
    ${heldList(r)}
    <div class="actions loadbox"><button type="button" class="primary" data-sf="load"${r.rows.length === 0 || r.unchosen > 0 || ui.busy ? " disabled" : ""}>Load ${n(r.rows.length)} gifts</button>${r.unchosen > 0 ? ` <span class="muted">First choose what ${r.unchosen} benefit${r.unchosen === 1 ? "" : "s"} become${r.unchosen === 1 ? "s" : ""}.</span>` : ""}</div>
    <p class="muted">Nothing is sent to donors or partners. No contact details are read from the files.</p>`;
}

export function salesforceCard(ui: SfUi): string {
  return `<div class="card sf-card"><h2>Salesforce files</h2>
    ${introHtml("For gifts that are only in Salesforce (Direct Debit, standing order, bank, cash, centre). Choose the two exports together: the gift lines with the website order ID, and the gift designations with the Is Implementable? column. Load the CRM files first, so gifts already there are recognised. The files are read in this browser.", "muted")}
    <div class="sf-form">
      <label class="fld"><span>The two Salesforce files (CSV)</span><input type="file" id="sf-files" multiple accept=".csv,text/csv"${ui.busy ? " disabled" : ""}></label>
      <label class="fld"><span>Only gifts dated from</span><input type="date" id="sf-from" value="${esc(ui.from)}"></label>
    </div>
    ${ui.names.length ? `<p class="muted">Read: ${ui.names.map(esc).join(", ")}</p>` : ""}
    ${ui.problems.map((p) => `<div class="note warnnote" role="alert">${esc(p)}</div>`).join("")}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}
    ${ui.result ? preview(ui.result, ui) : ""}
    ${ui.saved > 0 ? `<div class="sf-undo"><h3>Undo the Salesforce upload</h3><p class="muted">${n(ui.saved)} Salesforce gifts are saved. This takes out those with no partner, beneficiary or progress yet. CRM gifts stay, and your benefit choices are remembered.</p><button type="button" data-sf="remove"${ui.busy ? " disabled" : ""}>Remove Salesforce gifts with no work started</button></div>` : ""}
  </div>`;
}

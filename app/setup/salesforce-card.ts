/**
 * salesforce-card.ts
 *
 * What it does: the "Salesforce files" card of the Upload files page (DECISIONS 386): choose the files, check them, see what will load and why the rest will not, set what each benefit becomes (drag or choose), confirm same donors (before the first load; afterwards find them with the CRM files, DECISIONS 403), then load or take the upload out.
 * Who calls it: app/draw/page-body.ts. Depends on: the preset's result types and the shared page helpers. Pure: values in, HTML out.
 * Data flow: the screen's state in, HTML out. Clicks, changes and drops are handled in app/events/salesforce-events.ts.
 */

import { LEFT_OUT_WORDS, SKIP, type LeftOut, type SfResult } from "../../modules/28-salesforce-import/adapter";
import { itemLabel } from "../../modules/28-salesforce-import/matching";
import { esc, metric } from "../shared/pages";
import { introHtml } from "../shared/intro";
import { donorFinderSection, type FinderUi } from "./donor-finder-section";
import { diagnostics, SHOWN } from "./salesforce-diagnostics";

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
  tab: string; // the reason chosen in the lines not loaded (DECISIONS 465)
  confirm: "" | "load" | "remove"; // the question being asked in the card, in place of a browser box (DECISIONS 466)
  finder?: FinderUi; // finding the same donors, once gifts are saved (DECISIONS 403)
}

const n = (x: number): string => x.toLocaleString("en-GB");

function benefitTable(r: SfResult): string {
  const rows = r.benefits.map((b) => {
    const own = `<option value="new"${b.chosen === "new" ? " selected" : ""}>${r.hasCatalogue ? "Not in the CRM: make a new item" : `A new item: ${esc(b.benefit)}`}</option>`;
    const skip = b.ask ? `<option value="${SKIP}">Not for Amal Platform (owes no delivery)</option>` : "";
    const options = `${b.chosen === "" ? `<option value="" selected>${b.ask ? "Does it owe a delivery? Choose" : "Choose the CRM item"}</option>${skip}` : ""}${r.items.map((i) => `<option value="${esc(i.id)}"${b.chosen === i.id ? " selected" : ""}>${esc(itemLabel(i, r.items))}</option>`).join("")}${own}`;
    return `<tr data-sf-drop="${esc(b.benefit)}"><td>${esc(b.benefit)}${b.ask ? ' <span class="pill review">New</span>' : b.chosen === "" ? ' <span class="pill review">Choose</span>' : ""}</td><td class="num">${n(b.ask ? b.waiting ?? 0 : b.lines)}</td><td class="num">${n(b.recurring)}</td><td><select aria-label="What ${esc(b.benefit)} becomes" data-sf-benefit="${esc(b.benefit)}">${options}</select></td></tr>`;
  }).join("");
  const asking = r.benefits.filter((b) => b.ask && b.chosen === "").length;
  const chips = r.items.map((i) => `<span class="chip" draggable="true" data-sf-item="${esc(i.id)}">${esc(itemLabel(i, r.items))}</span>`).join("");
  return `<h3>What each benefit becomes</h3>
    <p class="muted">A benefit with the same name as a CRM item uses that item. Drag a CRM item onto a row, or choose from its list.</p>
    ${asking > 0 ? `<div class="note warnnote" role="status"><b>${n(asking)} benefit${asking === 1 ? " has" : "s have"} not been seen before.</b> Say what each becomes if it owes the donor a delivery or a report, or choose Not for Amal Platform. Your answer is remembered. <button type="button" data-sf="skip-rest">None of these owe a delivery</button></div>` : ""}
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

// Rule (DECISIONS 466): the card asks its own question, with the answer beside it. No browser box, which can be missed or blocked.
const sure = (question: string, yes: string, label: string): string =>
  `<div class="note warnnote sf-sure" role="alertdialog" aria-label="Please confirm"><span>${esc(question)}</span> <span class="actions"><button type="button" class="primary" data-sf="${yes}">${esc(label)}</button> <button type="button" data-sf="cancel">Cancel</button></span></div>`;

function preview(r: SfResult, ui: SfUi): string {
  const warn = [
    r.items.length === 0 ? "No CRM gifts are saved yet. Upload the CRM files first, or gifts cannot be compared." : "",
    r.crmWithoutOrderNo > 0 ? `${n(r.crmWithoutOrderNo)} CRM gifts have no order number saved, so a copy of them here would not be recognised. Upload the CRM files again first, with the Order No column ticked in Donation lines.` : "",
  ].filter(Boolean).map((w) => `<div class="note warnnote" role="alert">${esc(w)}</div>`).join("");
  return `${warn}
    <div class="metrics">${metric(n(r.read), "Lines read")}${metric(n(r.rows.length), "Gifts to load")}${metric(n(r.leftOut.fromCrm), "Already from the CRM")}${metric(n(r.held.length), "To check", r.held.length ? "warn" : "")}</div>
    <div class="sf-grid">${leftOutTable(r)}${checksList(r, ui)}</div>
    ${benefitTable(r)}
    ${diagnostics(r, ui.tab)}
    ${ui.saved > 0 ? donorFinderSection(ui.finder ?? { names: [], problems: [], found: null, busy: "" }) : donorList(r, ui)}
    ${ui.confirm === "load" ? sure(`Load ${n(r.rows.length)} gifts from Salesforce? You can remove them later while no work has started on them.`, "load-yes", "Yes, load them") : ""}
    <div class="actions loadbox"><button type="button" class="primary" data-sf="load"${r.rows.length === 0 || r.unchosen > 0 || ui.busy || ui.confirm !== "" ? " disabled" : ""}>Load ${n(r.rows.length)} gifts</button>${r.unchosen > 0 ? ` <span class="muted">First choose what ${r.unchosen} benefit${r.unchosen === 1 ? "" : "s"} become${r.unchosen === 1 ? "s" : ""}.</span>` : ""}</div>
    <p class="muted">Nothing is sent to donors or partners. No contact details are read from the files.</p>`;
}

export function salesforceCard(ui: SfUi): string {
  return `<div class="card sf-card"><h2>Salesforce files</h2>
    ${introHtml("For gifts that are only in Salesforce (Direct Debit, standing order, bank, cash, centre). Choose the gift lines export with the website order ID. The gift designations export with the Is Implementable? column is optional: with it each line's own tag decides, without it your saved answers for each benefit do. Load the CRM files first, so gifts already there are recognised. The files are read in this browser.", "muted")}
    <div class="sf-form">
      <label class="fld"><span>The Salesforce files (CSV)</span><input type="file" id="sf-files" multiple accept=".csv,text/csv"${ui.busy ? " disabled" : ""}></label>
      <label class="fld"><span>Only gifts dated from</span><input type="date" id="sf-from" value="${esc(ui.from)}"></label>
    </div>
    ${ui.names.length ? `<p class="muted">Read: ${ui.names.map(esc).join(", ")}</p>` : ""}
    ${ui.problems.map((p) => `<div class="note warnnote" role="alert">${esc(p)}</div>`).join("")}
    ${ui.busy ? `<div class="progress" role="status"><span class="spinner"></span><span>${esc(ui.busy)}</span></div>` : ""}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}
    ${ui.result ? preview(ui.result, ui) : ""}
    ${ui.saved > 0 ? `<div class="sf-undo"><h3>Undo the Salesforce upload</h3><p class="muted">${n(ui.saved)} Salesforce gifts are saved. This takes out those with no partner, beneficiary or progress yet. CRM gifts stay, and your benefit choices are remembered.</p>${ui.confirm === "remove" ? sure("Remove the Salesforce gifts that no work has started on? CRM gifts are not touched.", "remove-yes", "Yes, remove them") : ""}<button type="button" data-sf="remove"${ui.busy || ui.confirm !== "" ? " disabled" : ""}>Remove Salesforce gifts with no work started</button></div>` : ""}
  </div>`;
}

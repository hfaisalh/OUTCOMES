/**
 * partner-form.ts
 *
 * What it does: draws the partner profile form, which is the first tab of the partner window (DECISIONS 69, 70), and reads it back.
 * The profile covers identity, contacts, where the partner works, the items it delivers and its capacity, how it reports, the result of its
 * due diligence (done in a separate tool) and the organisation's own extra fields. Only the name and the type are required.
 * Who calls it: app/main.ts. Depends on: Module 6 (statuses and due diligence results) and esc from pages.ts. The HTML builder is pure. The reader needs a page.
 */

import { switchHtml } from "../shared/switch";
import { DUE_DILIGENCE, FUNDING_METHODS, PARTNER_STATUSES, type Project } from "../../modules/06-projects/projects";
import { esc } from "../shared/pages";
import { REQ, reqMark } from "../shared/required-mark";
import { subTabs } from "../shared/sub-tabs";

export interface FormContext {
  types: string[]; // the organisation's own partner types
  fields: string[]; // the organisation's own extra fields
  items: { id: string; name: string }[]; // CRM items that need feedback, for "items it delivers"
  others: { id: string; name: string }[]; // partners that have an older structure to copy; the choice is offered only when there is one (DECISIONS 462)
}

// Document titles suggested when a link is added, from the VerifiAid checklist (DECISIONS 151). Any title can still be typed.
export const SUGGESTED_DOCS = ["Registration certificate", "Charity or NGO legal status", "Board or trustee list", "Conflict of interest policy", "Latest audited accounts", "Bank account details", "Safeguarding policy", "HR and staff policy", "Previous project reports", "Partner MOU", "Project proposal", "Strategic plan", "Annual report", "Organisation chart", "Insurance certificates", "Previous audit report"];

// One line of the partner's benefits: the benefit, its capacity, its cost per unit, and a button to take it off. Also used by the page when a benefit is added.
export const benefitRow = (id: string, name: string, t: { capacity?: number; costPerUnit?: number; currency?: string; inclusive?: boolean; note?: string } = {}): string => `<tr class="pf-benrow" data-item="${esc(id)}"><td>${esc(name)}</td>
  <td class="num"><input class="pf-cap" data-item="${esc(id)}" type="number" min="0" step="1" placeholder="Ceiling, optional" aria-label="Capacity ceiling for ${esc(name)}" value="${t.capacity ?? ""}" /></td>
  <td class="num"><input class="pf-cost" data-item="${esc(id)}" type="number" min="0" step="0.01" placeholder="Rate per unit" aria-label="Agreed rate per unit for ${esc(name)}" value="${t.costPerUnit ?? ""}" /></td>
  <td><input class="pf-cur" data-currency data-item="${esc(id)}" maxlength="3" placeholder="GBP" autocomplete="off" aria-label="Currency of the rate for ${esc(name)}" value="${esc(t.currency ?? "")}" /></td>
  <td class="c">${switchHtml({ label: `The rate for ${name} is all inclusive`, on: t.inclusive !== false, attrs: `data-pf-inclusive="${esc(id)}"`, compact: true, hint: "On: the partner's delivery costs are in the rate. Off: the partner may record extra delivery costs for this benefit." })}</td>
  <td><input class="pf-note" data-item="${esc(id)}" maxlength="200" placeholder="Note, optional" aria-label="Note on the agreement for ${esc(name)}" value="${esc(t.note ?? "")}" /></td>
  <td class="actcol"><button type="button" class="iconact" data-pf="rm-item" title="Take this benefit off" aria-label="Take ${esc(name)} off">&times;</button></td></tr>`;

const input = (id: string, label: string, value = "", type = "text", extra = "") => `<label class="pf-field"><span>${esc(label)}${reqMark(/\brequired\b/.test(extra))}</span><input id="${id}" type="${type}" value="${esc(value)}" ${extra} /></label>`;
const area = (id: string, label: string, value = "") => `<label class="pf-field wide"><span>${esc(label)}</span><textarea id="${id}" rows="2">${esc(value)}</textarea></label>`;
const select = (id: string, label: string, options: { id: string; label: string }[], value: string) => `<label class="pf-field"><span>${esc(label)}</span><select id="${id}">${options.map((o) => `<option value="${esc(o.id)}"${o.id === value ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>`;

// One contact: each box has its label above it, so a filled box still says what it is. On a wide window a contact is one line and only the first line shows the labels (DECISIONS 490).
const CONTACT_FIELDS: [string, string, string][] = [["name", "Name", ""], ["position", "Position", ""], ["phone", "Phone", ""], ["mobile", "Mobile", ""], ["email", "Email", ""], ["handles", "Deals with", "For example updates"]];
const contactRow = (c: { name?: string; position?: string; phone?: string; mobile?: string; email?: string; handles?: string } = {}) => `<div class="pf-row pf-contact">
  ${CONTACT_FIELDS.map(([f, label, hint]) => `<label class="pf-cf"><span>${label}</span><input data-f="${f}"${hint ? ` placeholder="${hint}"` : ""}${f === "email" ? ' type="email" autocomplete="off"' : f === "phone" || f === "mobile" ? ' type="tel"' : ""} value="${esc((c as Record<string, string | undefined>)[f] ?? "")}" /></label>`).join("")}</div>`;
const docRow = (d: { title?: string; url?: string } = {}) => `<div class="pf-row pf-doc"><input data-f="title" list="pf-doctitles" aria-label="Document" placeholder="Document, for example Agreement" value="${esc(d.title ?? "")}" /><input data-f="url" aria-label="Link to the document" placeholder="Link to the document" value="${esc(d.url ?? "")}" /></div>`;
export const NEW_CONTACT_ROW = contactRow();
export const NEW_DOC_ROW = docRow();

// The profile form as the body of the partner window: the fields, then the Save button (DECISIONS 69, 70).
export const partnerProfileHtml = (p: Partial<Project>, id: string, ctx: FormContext, error = ""): string => profileHtml(p, id, ctx, error);
function profileHtml(p: Partial<Project>, id: string, ctx: FormContext, error = ""): string {
  const types = [...new Set([...(p.type && !ctx.types.includes(p.type) ? [p.type] : []), ...ctx.types])];
  const picked = new Set(p.itemIds ?? []);
  const contacts = p.contacts && p.contacts.length ? p.contacts : [{}, {}];
  const docs = p.documents && p.documents.length ? p.documents : [{}];
  const sections = `
      <!--sub:identity-->
      <section class="pf-wide"><h3>Who they are</h3><div class="pf-grid">
        ${input("pf-name", "Name (working name)", p.name ?? "", "text", "required")}${input("pf-officialName", "Official name", p.officialName ?? "")}
        <label class="pf-field"><span>Type ${REQ}</span><select id="pf-type" aria-required="true"><option value="">Choose a type...</option>${types.map((t) => `<option value="${esc(t)}"${t === p.type ? " selected" : ""}>${esc(t)}</option>`).join("")}<option value="__new__">New type...</option></select></label>
        <label class="pf-field" id="pf-newtype-wrap" hidden><span>Name of the new type</span><input id="pf-newtype" placeholder="For example Mosque, Hospital, Supplier" /></label>
        ${select("pf-status", "Status", PARTNER_STATUSES, p.status ?? "pending")}${input("pf-reference", "Partner reference", p.reference ?? "")}
        ${input("pf-parent", "Part of a larger organisation", p.parent ?? "")}${input("pf-established", "Date established", p.established ?? "", "date")}${input("pf-partnershipStart", "Partnership started", p.partnershipStart ?? "", "date")}
      </div></section>
      <section class="pf-wide"><h3>Contacts</h3><div id="pf-contacts">${contacts.map(contactRow).join("")}</div><button data-pf="add-contact">Add a contact</button></section>
      <!--sub:delivery-->
      <section><h3>Where they work</h3><div class="pf-grid">${input("pf-countries", "Countries of operation", p.countries ?? "")}${input("pf-regions", "Regions and cities", p.regions ?? "")}</div>
        <p class="muted">Branches, regions and classrooms are clusters. They are set on the project: Projects, a project, then its Clusters tab.</p></section>
      <section><h3>How they report</h3><div class="pf-grid">${input("pf-reportVia", "How they send updates", p.reportVia ?? "")}${input("pf-reportContact", "Who to chase", p.reportContact ?? "")}${input("pf-language", "Language", p.language ?? "")}</div>${area("pf-media", "Media capacity: cameras, video, trained staff", p.media ?? "")}</section>
      <section><h3>Benefits they are active for</h3>
        <p class="muted">Add the benefits (gift items) this partner can fulfil, one line each. With none added it can take any item.</p><details class="more"><summary>How capacity and rates work</summary><p class="muted">A gift for an item is only offered to partners active for it. For each, you can set its capacity (how many at once) and the cost per unit agreed with this partner, for reference only. A capacity of 0 stops new work orders for that item. Without one, the capacity below is used. For a sponsorship benefit (where a beneficiary comes first) the room is worked out from the partner's own enrolled beneficiaries, so leave the capacity empty: a number typed here is only a ceiling that can hold the partner below what it has registered.</p></details>
        ${ctx.items.length ? `<div class="pf-bentable"><table><thead><tr><th>Benefit</th><th class="num">Capacity</th><th class="num">Agreed rate per unit</th><th>Currency</th><th class="c">All inclusive</th><th>Note</th><th class="actcol"><span class="sr-only">Actions</span></th></tr></thead><tbody id="pf-bentbody">${ctx.items.filter((i) => picked.has(i.id)).map((i) => benefitRow(i.id, i.name, p.benefitTerms?.[i.id])).join("")}</tbody></table>
          <p class="muted" id="pf-benempty"${picked.size ? " hidden" : ""}>No benefits added: this partner can take any benefit.</p></div>
          <div class="pf-additem"><select id="pf-additem" aria-label="Add a benefit"><option value="">Add a benefit...</option>${ctx.items.filter((i) => !picked.has(i.id)).map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</select></div>` : `<span class="muted">No items need feedback yet. Load the CRM files first.</span>`}
        <div class="pf-grid">${input("pf-capacity", "Capacity, jobs at once", p.capacity === undefined ? "" : String(p.capacity), "number", 'min="0"')}${input("pf-batchSize", "Batch size, work orders (10 if empty)", p.batchSize === undefined ? "" : String(p.batchSize), "number", 'min="1"')}${input("pf-capacityNote", "Capacity note", p.capacityNote ?? "")}</div></section>
      <!--sub:compliance-->
      <section><h3>Legal and funding</h3><div class="pf-grid">
        ${input("pf-registrationNumber", "Registration number", p.registrationNumber ?? "")}${input("pf-legalStatus", "Legal status", p.legalStatus ?? "", "text", 'placeholder="For example Registered charity, NGO, Company"')}${input("pf-sectors", "What they work in", p.sectors ?? "", "text", 'placeholder="For example Education, Health, WASH"')}
        ${select("pf-fundingMethod", "How money is sent to them", FUNDING_METHODS, p.fundingMethod ?? "")}${input("pf-fundingNote", "Funding note", p.fundingNote ?? "")}</div>
        <p class="muted">Only for information: AMAL Platform does not manage money. Bank details stay in your finance system, with a link under Documents if needed.</p></section>
      <section><h3>Safeguarding</h3><div class="pf-grid">${input("pf-safeguardingLead", "Safeguarding lead", p.safeguardingLead ?? "")}${input("pf-safeguardingContact", "How to reach them", p.safeguardingContact ?? "")}</div></section>
      <section><h3>Due diligence</h3><p class="muted">Done in your separate tool. Only the result is kept here. A partner can be active only while it is approved and in date.</p>
        <div class="pf-grid">${input("pf-ddReference", "Reference in that tool", p.ddReference ?? "")}${select("pf-ddStatus", "Result", DUE_DILIGENCE, p.ddStatus ?? "none")}${input("pf-ddReview", "Review due", p.ddReview ?? "", "date")}</div></section>
      <!--sub:more-->
      <section><h3>Notes and documents</h3>${area("pf-notes", "Notes", p.notes ?? "")}<div id="pf-docs">${docs.map(docRow).join("")}</div><datalist id="pf-doctitles">${SUGGESTED_DOCS.map((d) => `<option value="${esc(d)}"></option>`).join("")}</datalist><button data-pf="add-doc">Add a document link</button></section>
      <section><h3>Extra fields</h3>${ctx.fields.length ? `<div class="pf-grid">${ctx.fields.map((f) => `<label class="pf-field"><span>${esc(f)} <button class="linkbtn" data-pf="remove-field" data-name="${esc(f)}" title="Remove this field from every partner">remove</button></span><input data-custom="${esc(f)}" value="${esc(p.custom?.[f] ?? "")}" /></label>`).join("")}</div>` : `<p class="muted">None yet. Add any field you want on every partner.</p>`}
        <div class="actions"><input id="pf-newfield" placeholder="Name of a new field" /><button data-pf="add-field">Add field</button></div></section>
      ${id || ctx.others.length === 0 ? "" : `<section><h3>Structure (older)</h3><label class="pf-field"><span>Start the older structure from</span><select id="pf-copy"><option value="">Nothing</option>${ctx.others.map((o) => `<option value="${esc(o.id)}">A copy of ${esc(o.name)}</option>`).join("")}</select></label></section>`}
  `;
  return `<div class="pf-profile">
    <div class="pf-body">
      <p class="muted">Only the name and the type are required. The rest can be filled in later.</p>
      ${subTabs("pfsub", id || "new", sections, PROFILE_TABS)}
    </div>
    <footer>${id ? `<button class="danger" data-pf="remove" title="Remove this partner">Remove partner</button>` : ""}<span id="pf-error" class="pf-error" role="alert">${esc(error)}</span><button data-pf="cancel">Close</button><button class="primary" data-pf="save">Save partner</button></footer>
  </div>`;
}

// --- The sections of the profile (DECISIONS 369) ---
// Rule: a long profile is split into four sections a person opens one at a time, so nothing needs a long scroll. All four are drawn and the others only hidden, so what was typed is kept.
const PROFILE_TABS = { identity: "Identity", delivery: "Delivery", compliance: "Legal and safety", more: "Notes and more" };

// Reads the form back as the profile the server expects. Needs a page.
export function readPartnerForm(root: ParentNode): Record<string, unknown> {
  const val = (id: string) => (root.querySelector(`#${id}`) as HTMLInputElement | null)?.value ?? "";
  const rows = (sel: string) => [...root.querySelectorAll(sel)].map((r) => Object.fromEntries([...r.querySelectorAll("[data-f]")].map((i) => [(i as HTMLElement).dataset.f as string, (i as HTMLInputElement).value])));
  const type = val("pf-type") === "__new__" ? val("pf-newtype") : val("pf-type");
  const out: Record<string, unknown> = { type, terms: Object.fromEntries([...root.querySelectorAll(".pf-benrow")].map((r) => { const id = (r as HTMLElement).dataset.item ?? ""; const q = (c: string) => (root.querySelector(`.${c}[data-item="${id.replace(/"/g, "\\\"")}"]`) as HTMLInputElement | null)?.value ?? ""; const inc = root.querySelector(`.pf-benrow[data-item="${id.replace(/"/g, "\\\"")}"] input[role="switch"]`) as HTMLInputElement | null; return [id, { capacity: q("pf-cap"), costPerUnit: q("pf-cost"), currency: q("pf-cur"), note: q("pf-note"), inclusive: inc ? inc.checked : true }]; })), contacts: rows(".pf-contact"), documents: rows(".pf-doc"), itemIds: [...root.querySelectorAll(".pf-benrow")].map((r) => (r as HTMLElement).dataset.item ?? ""), custom: Object.fromEntries([...root.querySelectorAll("[data-custom]")].map((i) => [(i as HTMLElement).dataset.custom as string, (i as HTMLInputElement).value])) };
  for (const k of ["name", "officialName", "status", "reference", "parent", "established", "partnershipStart", "countries", "regions", "capacity", "capacityNote", "batchSize", "registrationNumber", "legalStatus", "sectors", "fundingMethod", "fundingNote", "safeguardingLead", "safeguardingContact", "reportVia", "reportContact", "language", "media", "ddReference", "ddStatus", "ddReview", "notes"]) out[k] = val(`pf-${k}`);
  return out;
}

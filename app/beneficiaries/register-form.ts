/**
 * register-form.ts
 *
 * What it does: the window that adds or changes one beneficiary (DECISIONS 163). A person has a name, date of birth, gender, place of birth, national ID or B-form number, which parent has died, guardian and relation, the admission decision and its reason, area and notes. Any record may name the partner that gave it and the partner's own ID for it. A household has a name, area, the persons in it
 * (ticked from the register) or a size, and notes. An existing record also has an Active switch at the top (saved with Save) and a "Remove this record" block with a reason (remove-block.ts), shown to the side that entered the record (DECISIONS 508). When the duplicate check finds a possible match, a tick box appears so a person can say it is a
 * different one and save again. Pure: it takes a record and returns HTML, and reads the form back into the request fields.
 * Layout (DECISIONS 241): the same window look as the gift window. A compact header with the ID and status, then cards in two columns (container query, one column when narrow): Identity, Family, Admission, Where and notes, and for a household Members. Every field keeps its id, so the request is read back the same way.
 * Who calls it: app/main.ts. Depends on: modules/07-beneficiaries/beneficiaries.ts and esc from pages.ts.
 */

import { windowTabs, winPanel } from "../shared/window-tabs";
import { switchHtml } from "../shared/switch";
import { placeFieldHtml } from "../shared/place-picker";
import { ELIGIBILITY_LABEL, KIND_LABEL, type Beneficiary, type BeneficiaryKind, type Eligibility } from "../../modules/07-beneficiaries/beneficiaries";
import { esc } from "../shared/pages";
import { pickerHtml } from "./household-picker";
import { removeBlockHtml } from "./remove-block";
import { enteredByOf } from "../../modules/07-beneficiaries/kept";

export const SIMILAR_NOTICE = "Possible match"; // the start of the message the duplicate check gives for a possible match

// What the window needs besides the record: the persons to tick for a household, and the partners a record can come from.
export function registerFormHtml(rec: Partial<Beneficiary>, id: string, kind: BeneficiaryKind, persons: Beneficiary[], error = "", partners: { id: string; name: string }[] = [], households: Beneficiary[] = [], projects: { id: string; name: string }[] = [], standing = "", history?: { tab: string; count: number; card: string }): string {
  const person = kind === "person";
  const members = new Set(rec.memberIds ?? []);
  // --- Small pieces ---
  // A field. `w` makes it take the whole row of its card.
  const input = (fid: string, label: string, value: string, extra = "", w = false): string => `<label${w ? ' class="w"' : ""}>${label}<input id="${fid}" value="${esc(value)}"${extra}></label>`;
  const parent = (fid: string, label: string, v: string | undefined): string => `<label>${label}<select id="${fid}"><option value="">Not known</option><option value="living"${v === "living" ? " selected" : ""}>Living</option><option value="deceased"${v === "deceased" ? " selected" : ""}>Deceased</option></select></label>`;
  const card = (title: string, fields: string, cls = ""): string => `<section class="gw-card rg-card${cls}"><h3>${title}</h3><div class="rg-grid">${fields}</div></section>`;

  // --- Cards of a person (the details an admission needs, from the orphan admission form, DECISIONS 164; more comes later through the partner portal) ---
  const identity = card("Identity", `${input("rg-name", "Name", rec.name ?? "", "", true)}${input("rg-dob", "Date of birth", rec.dob ?? "", ' type="date" autocomplete="off"')}
    <label>Gender<select id="rg-gender"><option value="">Not said</option><option value="female"${rec.gender === "female" ? " selected" : ""}>Female</option><option value="male"${rec.gender === "male" ? " selected" : ""}>Male</option></select></label>
    ${input("rg-pob", "Place of birth", rec.placeOfBirth ?? "")}${input("rg-idnumber", "National ID or B-form number", rec.idNumber ?? "")}`);
  const family = card("Family", `${parent("rg-father", "Father", rec.fatherStatus)}${parent("rg-mother", "Mother", rec.motherStatus)}
    ${input("rg-guardian", "Parent or guardian", rec.guardian ?? "")}${input("rg-guardianrel", "Guardian's relation to the beneficiary", rec.guardianRelation ?? "", ' placeholder="For example mother, uncle"')}`);
  const admission = card("Admission", `<label>Decision<select id="rg-eligibility">${(["", "ready", "review", "declined"] as Eligibility[]).map((e) => `<option value="${e}"${(rec.eligibility ?? "") === e ? " selected" : ""}>${esc(ELIGIBILITY_LABEL[e])}</option>`).join("")}</select></label>
    ${input("rg-eligibilitynote", "Reason for the decision", rec.eligibilityNote ?? "")}
    <div class="w">${switchHtml({ label: "Priority", id: "rg-priority", on: rec.priority === true, hint: "On: goes to the front of the waiting list, and is funded first among the partner's own beneficiaries" })}</div>
    ${input("rg-prioritynote", "Why they have priority", rec.priorityNote ?? "", ' placeholder="For example both parents deceased"', true)}`);
  // --- Cards of a household ---
  const householdIdentity = card("Household", `${input("rg-name", "Family or household name", rec.name ?? "", "", true)}${input("rg-size", "Number of people (if the persons are not listed)", rec.size === undefined ? "" : String(rec.size), ' type="number" min="1" max="60"', true)}`);
  const membersCard = `<section class="gw-card rg-card"><h3>Persons in this household</h3>${pickerHtml(persons, [...members], households, id)}</section>`;
  // --- Cards of both ---
  // Rule (DECISIONS 246): the project a person is meant for. With it, admission is decided by completeness and they join the project's waiting list. `standing` says where they are in the line.
  const target = person ? `<label class="w">Meant for project<select id="rg-target"><option value="">None (not waiting for a project)</option>${projects.map((p) => `<option value="${esc(p.id)}"${rec.targetProjectId === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>${standing ? `<p class="muted w">${esc(standing)}</p>` : ""}` : "";
  const where = card("Where and source", `${target}${placeFieldHtml("rg-area", rec.area ?? "", rec.locationId ?? "", "A village or district, not a full address.", "Area")}
    <label>Given by partner<select id="rg-partner"><option value="">None</option>${partners.map((p) => `<option value="${esc(p.id)}"${rec.partnerId === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
    ${input("rg-partnerref", "The partner's own ID for it", rec.partnerRef ?? "")}${input("rg-notes", "Notes", rec.notes ?? "", "", true)}`);
  const same = error.startsWith(SIMILAR_NOTICE) ? `<label class="rg-same"><input type="checkbox" id="rg-different"> This is a different ${person ? "person" : "household"}, not the one above</label>` : "";
  // Rule (DECISIONS 508): whoever entered a record may remove it. Staff see the Remove block for what staff entered, and one line saying who can for the rest.
  const byPartner = id !== "" && enteredByOf({ partnerId: rec.partnerId ?? "", partnerRef: rec.partnerRef ?? "", ...(rec.enteredBy ? { enteredBy: rec.enteredBy } : {}) }) === "partner";
  const remove = id ? removeBlockHtml({ prefix: "rg", name: rec.name ?? id, button: 'data-bn="remove"', ...(byPartner ? { refused: `Entered by ${partners.find((x) => x.id === rec.partnerId)?.name ?? "the partner"}, so only they can remove this record. To stop supporting them, switch Active off.` } : {}) }) : "";
  // Rule (DECISIONS 508): records are kept. Erasing for good is only for when the law requires it, and the legal reason is written down.
  const danger = id ? `${remove}<details class="rg-danger"><summary>Download their data, or erase for good when the law requires it</summary>
      <p class="muted">Download everything Amal Platform holds about ${esc(rec.name ?? id)} as a file. Erasing is different from removing: it deletes the record for good, with ${person ? "their enrolments and the funding allocated to them" : "the household and its enrolments"}, and what the change log says about them. ${person ? "" : "The persons in the household stay. "}Do it only when the law requires it. This cannot be undone.</p>
      <div class="rg-dangerrow"><button type="button" data-bn="export">Download their data</button><input id="rg-erase-reason" placeholder="The legal reason for erasing" aria-label="The legal reason for erasing" maxlength="300" autocomplete="off"><input id="rg-erase-confirm" placeholder="Type ${esc(id)} to confirm" aria-label="Type ${esc(id)} to confirm erasing" autocomplete="off"><button type="button" class="danger" data-bn="erase">Erase for good</button></div><p class="pf-error" id="rg-erase-note" role="alert"></p></details>` : "";
  // The sub line under the title: the ID, the kind and the status.
  const sub = id ? `<div class="gw-sub"><span class="muted">${esc(id)}</span><span class="muted">${KIND_LABEL[kind]}</span>${switchHtml({ label: "Active", id: "rg-status", on: rec.status !== "inactive", hint: "Off: inactive, kept on the register but not offered for new support. Applied when you press Save." })}</div>` : `<div class="gw-sub muted">Contact details stay in the CRM</div>`;

  // --- The window ---
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-label="Beneficiary"><div class="pf-box">
    <header role="none" class="gw-head"><div><h2>${id ? esc(rec.name ?? "Beneficiary") : `New ${KIND_LABEL[kind].toLowerCase()}`}</h2>${sub}</div><button data-bn="cancel" aria-label="Close">Close</button></header>
    ${history ? windowTabs("ben", id, [{ id: "profile", label: "Profile" }, { id: "history", label: "History", count: history.count }], history.tab, "Sections of this beneficiary") : ""}
    <div class="pf-body gw rg-body"${history ? ` ${winPanel("ben", "profile", history.tab)}` : ""}><div class="gw-cols rg-cols">
      ${person ? `<div class="rg-col">${identity}${family}</div><div class="rg-col">${admission}${where}</div>` : `<div class="rg-col">${householdIdentity}${membersCard}</div><div class="rg-col">${where}</div>`}
    </div>
    ${same}${danger}
    <p class="muted rg-foot">Tell the family at admission: this record is kept for legal reasons and cannot be deleted on request. Contact details, health records, fingerprints and documents are not kept here. They stay in the CRM or with the partner, and come later through the partner portal.</p>
    </div>
    ${history ? `<div class="pf-body gw rg-body" ${winPanel("ben", "history", history.tab)}>${history.card}</div>` : ""}
    <footer><span id="rg-error" class="pf-error" role="alert">${esc(error)}</span><button data-bn="cancel">Cancel</button><button class="primary" data-bn="save">Save</button></footer>
  </div></div>`;
}

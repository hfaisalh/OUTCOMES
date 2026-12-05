/**
 * project-form.ts
 *
 * What it does: draws the project form (a pop-up) and reads it back (DECISIONS 76, 154, 159). A project has a Display Name, its Original Name (the CRM's own project name, fixed once set), the benefits it
 * offers, the partners (vendors) that deliver it in order, its dates, place and lead (DECISIONS 530), and notes. An existing project also has a Diary tab (diary-tab.ts). The HTML builder is pure. The reader needs a page.
 * Who calls it: app/main.ts. Depends on: Module 6 (GiftProject) and esc from pages.ts.
 */

import { reportsTabHtml, type ReportsTabData } from "./reports-tab";
import { emptyDistributions, eventsOf, type Distributions } from "../../modules/40-distributions/distributions";
import { distributionsTabHtml } from "./distributions-tab";
import { switchHtml } from "../shared/switch";
import type { GiftProject, Project } from "../../modules/06-projects/projects";
import { clustersTabHtml } from "./clusters-tab";
import { clusterStateOf } from "../../modules/06-projects/clusters";
import type { Beneficiary } from "../../modules/07-beneficiaries/beneficiaries";
import type { Enrolment } from "../../modules/07-beneficiaries/enrolments";
import type { StockItem } from "../../modules/09-allocation/stock";
import type { Allocation } from "../../modules/09-allocation/allocation";
import { esc } from "../shared/pages";
import type { InstituteData } from "./institute-tab";
import { subTabs } from "../shared/sub-tabs";
import { info } from "../shared/info";
import { diaryTabHtml } from "./diary-tab";
import { emptyDiary, entriesOf, type Diary } from "../../modules/38-diary/diary";
import { REQ } from "../shared/required-mark";

export interface ProjectFormContext {
  crmNames: { name: string; gifts: number }[]; // the names the CRM uses on gifts
  partners: Project[];
  items?: { id: string; name: string }[]; // the benefits (gift items) a project can offer
  diary?: Diary | null; // the updates diary, for the Diary tab (DECISIONS 530)
  today?: string;
  distributions?: Distributions | null; // the distribution record, for the Distributions tab (DECISIONS 532)
  canAttach?: boolean; // the document store is on, so a file can be attached to an update or a distribution (DECISIONS 533)
  reports?: ReportsTabData; // what the Reports tab draws from (DECISIONS 532). Absent: no Reports tab (the demo)
  paidBy?: string; // what pays for it: "Gifts", "Funder", "Source" or a mix, "" when it has no work yet (DECISIONS 531)
  people?: { beneficiaries: Beneficiary[]; enrolments: Enrolment[]; allocations?: Allocation[]; stock?: StockItem[]; stockItemIds?: string[]; receivers?: Record<string, string>; institute?: InstituteData }; // the register and the enrolments, for the Beneficiaries tab of a cluster (DECISIONS 167)
}

// The sections of the Details tab (DECISIONS 369): the benefits and the partners are long lists, so each has its own section.
const PROJECT_TABS = { basics: "Name and notes", benefits: "Benefits", partners: "Partners", rules: "Enrolment and outcomes" };

export function projectFormHtml(g: Partial<GiftProject>, id: string, ctx: ProjectFormContext, error = "", tab: "details" | "clusters" | "diary" | "distributions" | "reports" = "details"): string {
  const diary = ctx.diary ?? emptyDiary(), today = ctx.today ?? new Date().toISOString().slice(0, 10), updates = id ? entriesOf(diary, id).length : 0, given = id && ctx.distributions ? eventsOf(ctx.distributions, id).length : 0;
  // Rule (DECISIONS 159): the CRM name is shown fixed once the project has one. An older project has its own name as its CRM name.
  const crmLocked = id ? (g.crmName === undefined ? (g.name ?? "") : g.crmName) : "";
  const partners = new Set(g.partnerIds ?? []);
  const items = new Set(g.itemIds ?? []);
  // The project's own vendors first, in their priority order, then the other partners.
  const ordered = [...(g.partnerIds ?? []).map((id) => ctx.partners.find((p) => p.id === id)).filter((p): p is Project => p !== undefined), ...ctx.partners.filter((p) => !partners.has(p.id))];
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-label="Project"><div class="pf-box">
    <header role="none" class="gw-head"><div><h2>${id ? esc(g.name ?? "Project") : "New project"}</h2>${id && (crmLocked || ctx.paidBy) ? `<div class="gw-sub muted">${[crmLocked ? `CRM project ${esc(crmLocked)}` : "", ctx.paidBy ? `Paid by: ${esc(ctx.paidBy)}` : ""].filter((x) => x !== "").join(" · ")}</div>` : ""}</div><button data-pj="cancel" aria-label="Close">Close</button></header>
    ${id ? `<nav class="pf-tabs" role="tablist"><button type="button" role="tab" class="${tab === "details" ? "on" : ""}" data-pj="tab" data-tab="details">Details</button><button type="button" role="tab" class="${tab === "clusters" ? "on" : ""}" data-pj="tab" data-tab="clusters">Clusters${(g.clusters ?? []).length ? ` <span class="muted">(${(g.clusters ?? []).length})</span>` : ""}</button>${ctx.diary ? `<button type="button" role="tab" class="${tab === "diary" ? "on" : ""}" data-pj="tab" data-tab="diary">Diary${updates ? ` <span class="muted">(${updates})</span>` : ""}</button>` : ""}${ctx.distributions ? `<button type="button" role="tab" class="${tab === "distributions" ? "on" : ""}" data-pj="tab" data-tab="distributions">Distributions${given ? ` <span class="muted">(${given})</span>` : ""}</button>` : ""}${ctx.reports ? `<button type="button" role="tab" class="${tab === "reports" ? "on" : ""}" data-pj="tab" data-tab="reports">Reports</button>` : ""}</nav>` : ""}
    ${id && tab === "reports" && ctx.reports ? reportsTabHtml({ ...ctx.reports, error }) : ""}
    ${id && tab === "distributions" ? distributionsTabHtml(id, ctx.distributions ?? emptyDistributions(), today, error, ctx.canAttach === true) : ""}
    ${id && tab === "diary" ? diaryTabHtml(g, id, diary, today, error, ctx.canAttach === true) : ""}
    ${id && (tab === "diary" || tab === "distributions" || tab === "reports") ? "" : id && tab === "clusters" ? clustersTabHtml(clusterStateOf(g.levels, g.clusters), error, ctx.people ? { projectId: id, items: (g.itemIds ?? []).length > 0 ? (ctx.items ?? []).filter((i) => (g.itemIds ?? []).includes(i.id)) : ctx.items ?? [], beneficiaries: ctx.people.beneficiaries, enrolments: ctx.people.enrolments, ...(ctx.people.allocations ? { allocations: ctx.people.allocations } : {}), itemNames: Object.fromEntries((ctx.items ?? []).map((i) => [i.id, i.name])), ...(ctx.people.receivers ? { receivers: ctx.people.receivers } : {}), ...(ctx.people.institute ? { institute: ctx.people.institute } : {}), enrolItemIds: (ctx.items ?? []).filter((i) => !(ctx.people?.stockItemIds ?? []).includes(i.id)).map((i) => i.id), stock: (ctx.people.stock ?? []).filter((s) => s.giftProjectId === id), stockItems: ((g.itemIds ?? []).length > 0 ? (ctx.items ?? []).filter((i) => (g.itemIds ?? []).includes(i.id)) : ctx.items ?? []).filter((i) => (ctx.people?.stockItemIds ?? []).includes(i.id)), partners: (g.partnerIds ?? []).map((pid) => ({ id: pid, name: ctx.partners.find((p) => p.id === pid)?.name ?? pid })) } : undefined) : `<div class="pf-body">${subTabs("pjsub", id || "new", `
      <!--sub:basics-->
      <section><div class="pf-grid"><label class="pf-field"><span>Display Name ${REQ}</span><input id="pr-name" value="${esc(g.name ?? "")}" placeholder="For example Aghosh" required /></label>
        ${crmLocked ? `<label class="pf-field"><span>Original Name (fixed)</span><input id="pr-crm-locked" value="${esc(crmLocked)}" readonly aria-readonly="true" title="The CRM's own project name. It cannot be changed, so this project stays tied to it." /></label>`
          : `<label class="pf-field"><span>Original Name</span><select id="pr-crm" aria-label="Original Name"><option value="">Not linked to a CRM project</option>${ctx.crmNames.map((n) => `<option value="${esc(n.name)}">${esc(n.name)} (${n.gifts})</option>`).join("")}</select></label>`}</div>
        <p class="muted">${crmLocked ? "The Original Name is the CRM's own project name. It is the project's hard link to the CRM and cannot be changed. Give the project any Display Name you like to see in AMAL Platform." : "Choose the CRM project name it answers to: its Original Name. Once saved, it is fixed. Leave it unlinked for a project made only in AMAL Platform."}</p></section>
      <section><h3>Dates, place and lead</h3><div class="pf-grid pr-header">
        <label class="pf-field"><span>Start</span><input type="date" id="pr-start" value="${esc(g.start ?? "")}"></label>
        <label class="pf-field"><span>Planned end</span><input type="date" id="pr-planned" value="${esc(g.plannedEnd ?? "")}"></label>
        <label class="pf-field"><span>Finished on</span><input type="date" id="pr-actual" value="${esc(g.actualEnd ?? "")}"></label>
        <label class="pf-field"><span>Place</span><input id="pr-place" value="${esc(g.place ?? "")}" placeholder="District or town" autocomplete="off"></label>
        <label class="pf-field"><span>Lead</span><input id="pr-lead" value="${esc(g.lead ?? "")}" placeholder="Who leads it" autocomplete="off"></label></div>
        <div class="pf-grid"><label class="pf-field wide"><span>Files folder (link)</span><input id="pr-folder" type="url" inputmode="url" value="${esc(g.folderLink ?? "")}" placeholder="https://" autocomplete="off" spellcheck="false" maxlength="300"></label></div>
        ${g.folderLink ? `<p class="pr-folder-open"><a href="${esc(g.folderLink)}" target="_blank" rel="noopener noreferrer">Open the files folder</a> <span class="muted">opens in a new tab</span></p>` : ""}
        <p class="muted">All optional. With a planned end, the project says whether it is on time. Leave the planned end empty for a standing programme.${info("In progress until the planned end. Running late from the day after, while it is still open. Once it has a finished date: Completed on time, or Completed late with the days.", "how a project stands")} The files folder is for a project whose photos, bills and reports already sit in a shared folder: paste its link and it opens from here.${info("Only people in your organisation see this link. A partner or a funder is never shown it. AMAL Platform keeps the link only: it does not copy or read the files.", "the files folder")}</p></section>
      <section><label class="pf-field wide"><span>Notes</span><textarea id="pr-notes" rows="2">${esc(g.notes ?? "")}</textarea></label></section>
      <!--sub:benefits-->
      <section><h3>Benefits offered</h3><p class="muted">Tick the benefits this project offers. None ticked: it offers any.${info("A benefit is a gift item. A gift for a benefit this project does not offer waits for a person to decide.", "benefits offered")}</p>
        ${(ctx.items ?? []).length > 12 ? `<div class="pf-itemtools"><input type="search" id="pr-item-find" placeholder="Find a benefit" aria-label="Find a benefit" autocomplete="off"><span class="muted" id="pr-item-count">${items.size ? `${items.size} ticked` : "None ticked: offers any"}</span></div>` : ""}
        <div class="pf-items" id="pr-items">${(ctx.items ?? []).length ? [...(ctx.items ?? [])].sort((x, y) => Number(items.has(y.id)) - Number(items.has(x.id)) || x.name.localeCompare(y.name)).map((i) => `<label class="tick" title="${esc(i.name)}"><input type="checkbox" class="pr-item" value="${esc(i.id)}"${items.has(i.id) ? " checked" : ""} /><span>${esc(i.name)}</span></label>`).join("") : '<span class="muted">No items yet. They appear when gifts arrive from the CRM.</span>'}</div></section>
      <!--sub:partners-->
      <section><h3>Partners / vendors</h3><p class="muted">Tick who delivers this project. Work goes to the first until it is full, then the next.${info("Drag a row, or use its arrows, to change the order. A partner that is not ticked takes no work. With none ticked, the project's gifts wait for a person to decide.", "the order of partners")}</p>
        <div class="pf-vendors" id="pr-vendors">${ordered.length ? ordered.map((p) => `<div class="pf-vendor" draggable="true"><span class="pf-vgrip" aria-hidden="true" title="Drag to change the order"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span><span class="pf-vnum" aria-hidden="true"></span><label class="tick"><input type="checkbox" class="pr-partner" value="${esc(p.id)}"${partners.has(p.id) ? " checked" : ""} /><span>${esc(p.name)}</span></label><span class="pf-vbtns"><button type="button" data-pj="vup" aria-label="Move ${esc(p.name)} up" title="Move up">&uarr;</button><button type="button" data-pj="vdown" aria-label="Move ${esc(p.name)} down" title="Move down">&darr;</button></span></div>`).join("") : '<span class="muted">No partners yet. Add them on the Partners page.</span>'}</div></section>
      <!--sub:rules-->
      <section><h3>Enrolment</h3><div class="pf-switchline">${switchHtml({ label: "Enrol automatically", id: "pr-enrolauto", on: g.enrolAuto === true })}${info("When on, the next beneficiary waiting for this project (ready; people with priority first, then first in first out) is enrolled by itself, in the cluster with the most vacancies, whenever there is room. Leave it off to enrol by hand.", "enrolling automatically")}</div></section>
      <section><h3>Shared outcomes</h3><div class="pf-switchline">${switchHtml({ label: "Gifts share an outcome", id: "pr-share", on: g.noShare !== true })}${info("When on, gifts for a benefit that costs more than one gift (a house, a well) join one outcome until it is funded, and the outcome lists every donor. Turn it off and each gift makes its own outcome.", "shared outcomes")}</div></section>
    `, PROJECT_TABS, true)}</div>`}
    ${id && tab !== "details" ? '<footer><button data-pj="cancel">Close</button></footer>' : `    <footer><span id="pr-error" class="pf-error" role="alert">${esc(error)}</span>${id ? '<button class="danger" data-pj="remove" title="Remove this project. Gifts that carried its CRM project name then have no project">Remove project</button>' : ""}<button data-pj="cancel">Cancel</button><button class="primary" data-pj="save">Save project</button></footer>`}
  </div></div>`;
}

// Reads the form back as the profile the server expects. Needs a page.
export function readProjectForm(root: ParentNode): Record<string, unknown> {
  const val = (id: string) => (root.querySelector(`#${id}`) as HTMLInputElement | null)?.value ?? "";
  return { name: val("pr-name"), crmName: val("pr-crm"), start: val("pr-start"), plannedEnd: val("pr-planned"), actualEnd: val("pr-actual"), place: val("pr-place"), lead: val("pr-lead"), folderLink: val("pr-folder"), partnerIds: [...root.querySelectorAll(".pr-partner:checked")].map((i) => (i as HTMLInputElement).value), itemIds: [...root.querySelectorAll(".pr-item:checked")].map((i) => (i as HTMLInputElement).value), enrolAuto: (root.querySelector("#pr-enrolauto") as HTMLInputElement | null)?.checked === true, share: (root.querySelector("#pr-share") as HTMLInputElement | null)?.checked, notes: val("pr-notes") }; // share is absent when the form is not showing that switch, so the project keeps what it has
}

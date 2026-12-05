/**
 * pages.ts
 *
 * What it does: what the pages share: the View they are given, escaping, small pieces (pickers, metrics), the gift line list with its filters, and a few Data cards.
 * It has no events and no business rules. Each page of its own is in a file of its own.
 * Who calls it: the page files and app/draw/page-body.ts.
 * Depends on: the connector types, menu.ts and demo-data.ts (categories list).
 */

import type { Step } from "../../modules/09-allocation/order"; import { introHtml } from "./intro";
import type { PartnerCost } from "../../modules/15-partner-costs/costs";
import type { Place } from "../../modules/14-locations/locations";

import type { AttentionItem } from "../../modules/04-triage/triage";

import type { BeneficiaryFilter, Register } from "../../modules/07-beneficiaries/beneficiaries";
import type { Enrolments } from "../../modules/07-beneficiaries/enrolments";
import type { Assignments } from "../../modules/08-assignment/assignment";
import type { Confirmations } from "../../modules/11-confirmation/confirmation";
import type { Progress } from "../../modules/12-progress/progress";
import type { ConfirmFilter } from "../allocation/confirmation-page";
import type { ProjectFilter } from "../projects/projects-page";
import type { Allocations } from "../../modules/09-allocation/allocation";
import { filterWorkOrders, isFiltering, NO_CRITERIA, type Criteria } from "../../modules/01c-crm-connector/filter";
import { partsOf } from "../../modules/01c-crm-connector/work-orders";
import type { OutcomeAllocation, Outcome } from "../../modules/05-outcomes/outcomes";
import type { GiftProject, Node, Project } from "../../modules/06-projects/projects";
import type { BenFilter } from "../beneficiaries/beneficiaries-page";
import { shortDate, shortDateTime } from "./dates";
import { SYM } from "./symbols";
import type { OutcomeType } from "../../modules/05-outcomes/outcome-types";
import { noIndividualDonor } from "../../modules/01c-crm-connector/credits";
import type { AuditRecord } from "../../modules/01f-batch-audit/audit";
import type { MWF_CRM_CONFIG } from "../../modules/01c-crm-connector/feed";
import type { ReviewItem, WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import type { RunInfo } from "../../modules/00-platform/store";
import { type Category, type FrameworkTemplate } from "../../modules/02-project-rules/categories";

export type Filter = "all" | "ready" | "unrouted" | "review" | "look" | "manual" | "excluded" | "waiting" | "stopped" | "attention"; // waiting, stopped and attention are the quick filters the Gifts tiles give (DECISIONS 216)

export interface View {
  workOrders: WorkOrder[];
  review: ReviewItem[];
  itemCategories: Record<string, string>;
  flaggedItems: { id: string; name: string; count: number }[]; // CRM items that need feedback, with how many work orders each has
  filter: Filter;
  criteria?: Criteria; // the Work orders filter boxes (DECISIONS 48)
  scopeCriteria?: Record<string, Criteria>; // the filter boxes inside each Needs attention entry, by list id
  selected?: string[]; // work order keys ticked for a bulk exclude or restore (DECISIONS 49)
  orderTypes?: string[]; // the switches of the Dashboard orders card (DECISIONS 409)
  flowBy?: string; // what the Dashboard river measures: "value" or "gifts" (DECISIONS 411)
  attnTab?: string; donorTab?: string; // the chips of Needs attention (DECISIONS 404)
  openAttn?: string[]; // Needs attention entries whose lines are open
  outcomes?: Outcome[]; // what gifts are allocated to (DECISIONS 61)
  outcomeAllocations?: OutcomeAllocation[];
  today?: string; // today as YYYY-MM-DD, so the month by month view can be drawn and tested for any date
  requireRef?: boolean; // place gifts only on beneficiaries that have an ID (DECISIONS 75)
  payRules?: import("../../modules/04b-commitments/pay-rules").SavedPayRules; graceDays?: number; // the payment reading numbers (DECISIONS 395), and the days a payment may be unpaid before the place may be released (DECISIONS 74)
  outbox?: import("../../modules/23-outbox/types").Outbox; obxUi?: import("../communications/communications-ui").ObxUi; timelineUi?: import("../timeline/timeline-ui").TimelineUi; winTabs?: Record<string, { subject: string; tab: string }>; templates?: import("../../modules/22-templates/templates").Templates; tplUi?: import("../templates/templates-ui").TemplatesUi; agreements?: import("../../modules/19-agreements/agreements").Agreements; // the report templates and the Templates page's screen state (DECISIONS 350), and the agreements library (DECISIONS 343)
  agrBase?: string; // the agreement a new one is a version of (DECISIONS 344). Absent: the latest
  agrEdit?: string; // "" none, "new" a new agreement, or the ID being corrected
  proposals?: import("../../modules/29-proposals/types").Proposals; // funders, catalogues and proposals (DECISIONS 414)
  orgName?: string; // this organisation's name, for the Organisation column on Users (DECISIONS 421)
  agrDraft?: { from: string; note: string; rates: import("../../modules/19-agreements/agreements").Rate[]; revises?: string; dropOk?: boolean }; // what was typed and not saved yet
  agrError?: string;
  canSendAgreements?: boolean; // false for a person who may not approve for MWF
  flowWidth?: number; // the width the Workflows chart is drawn to, measured by the page
  renewalDays?: number; // days a completed plan's beneficiary is kept for its sponsor's renewal (DECISIONS 340)
  behind?: Record<string, number>; // days overdue of each recurring gift behind on payment (DECISIONS 339)
  releases?: { key: string; days: number }[]; // the gifts waiting for a manager's answer on releasing the place
  releaseHolds?: { key: string; until: string; by: string; at: string }[]; // gifts kept waiting
  releaseLog?: { commitmentKey: string; outcomeId: string; by: string; at: string; daysOverdue: number }[]; // the latest releases
  canDecideReleases?: boolean; // false for a person who may not approve a release
  giftProjects?: GiftProject[]; // the projects donors choose and the partners that deliver them (DECISIONS 76)
  benFilter?: BenFilter; // the filters on the Outcomes list page
  beneficiaries?: Register; // the Beneficiary register (DECISIONS 163)
  locations?: Place[]; // the checked places in use (DECISIONS 274)
  allocationSteps?: Step[]; // the order a gift looks for a place in (DECISIONS 293)
  priorityGifts?: string[]; // the gifts marked Priority, as assignment keys (DECISIONS 284)
  partnerCosts?: PartnerCost[]; // what partners recorded as spent, for the Dashboard card (DECISIONS 280)
  allocations?: Allocations; // which place each assigned gift fills (DECISIONS 175)
  assignments?: Assignments; // which partner each gift was assigned to (DECISIONS 170)
  confirmations?: Confirmations; // the partners' answers to those assignments (DECISIONS 231)
  progress?: Progress; // the steps taken after allocation and the batches closed (DECISIONS 232)
  prgFilter?: string; // the tile chosen on the Progress page
  cnfFilter?: ConfirmFilter; // the tile chosen on the Confirmation page
  pjFilter?: ProjectFilter; // the tile chosen on the Projects page
  allocFilter?: string; // the filter on the Allocate page: all, open, allocated
  pageTab?: Record<string, string>; // the tab open on a page that has tabs (Assignment, Allocate)
  assignFilter?: string; // the filter on the Assignment page: all, open, assigned
  enrolments?: Enrolments; // who is enrolled in which cluster (DECISIONS 167)
  outcomeRecFilter?: { text: string; project: string; type: string; show: "" | "underfunded" | "missed" | "ended" }; // the filters on the Outcomes list (DECISIONS 197)
  outcomeRecSort?: { key: string; dir: "asc" | "desc" };
  giftKeys?: { label: string; keys: string[] } | null; // only these gifts (assignment keys), set by a click on a Dashboard chart
  giftColFilters?: Record<string, string[]>; // the values chosen in a Gifts column, by column (DECISIONS 217)
  giftFiltOpen?: string; // the column whose value list is open
  giftHidden?: string[]; // the Gifts list columns a person has hidden (DECISIONS 215)
  giftColsOpen?: boolean; // whether the column chooser is open
  giftSort?: { key: string; dir: "asc" | "desc" }; // the column the Gifts list is sorted by (DECISIONS 214)
  registerSort?: { key: string; dir: "asc" | "desc" }; // the column the Beneficiaries list is sorted by (DECISIONS 196)
  registerFilter?: BeneficiaryFilter; // the filters on the Beneficiaries page
  projects?: Project[]; // the partners (the code still calls a partner a Project) and their structures (DECISIONS 65)
  nodes?: Node[]; // the places in them
  openProject?: string; // the project open on the Projects page
  message: string;
  config: typeof MWF_CRM_CONFIG;
  categories: Category[];
  frameworks?: FrameworkTemplate[]; // framework templates (DECISIONS 59)
  itemIcons?: Record<string, string>; // the icon chosen for an item (DECISIONS 107)
  features?: Record<string, boolean>; // which features are on (DECISIONS 332)
  qaMarks?: import("../../modules/35-testing/checks").Marks;
  docStore?: { settings: import("../../modules/37-doc-store/settings").DocStoreSettings; host: import("../../modules/37-doc-store/settings").DocStoreHost } | null; // the document store (DECISIONS 520)
  distributions?: import("../../modules/40-distributions/distributions").Distributions | null; // the distribution record of the projects (DECISIONS 532)
  sourceOrders?: import("../../modules/39-source-orders/types").SourceOrders | null; // Sources and Source orders (DECISIONS 531)
  diary?: import("../../modules/38-diary/diary").Diary | null; // the updates diary of the projects (DECISIONS 530)
  governance?: import("../../modules/36-governance/types").Governance | null; // Governance (DECISIONS 515) // the testing checklist's marks, for the Testing checklist page of a sandbox (DECISIONS 510)
  reps?: import("../../modules/34-reps/reps").Rep[]; // the rep register, for the Reps card on the Organisation page (DECISIONS 504)
  orgProfile?: import("../../modules/32-org-profile/profile").OrgProfile; // the organisation's own details, for the Profile card and the first step of the setup guide (DECISIONS 452)
  autoRules?: Partial<import("../../modules/18-automation/rules").AutoRules>; // the automatic work's settings (DECISIONS 326)
  autoLast?: { at: string; by: string; text: string }; // the last run of the automatic work
  itemTimelines?: import("../../modules/02-project-rules/timeline").ItemTimelines; // the timeline of an item, by item (DECISIONS 314)
  itemUnits?: Record<string, number>; // the units that make one whole beneficiary, by item (DECISIONS 188)
  itemKinds?: Record<string, string>; // the kind of benefit chosen for an item (DECISIONS 143)
  kindFeatures?: Record<string, unknown>; // the features of the kinds a person changed (DECISIONS 146)
  kindSel?: string; // the kind the Benefits page shows (DECISIONS 146)
  outcomeTypes?: OutcomeType[];
  workflowSuggestions?: Record<string, string>; // item id to the workflow its name suggests (DECISIONS 130)
  workflowSel?: { id: string; stage: number; parts: number; allocated: boolean; pick?: string; iconPick?: string; hide?: string[] }; // which workflow and stage the Workflows page shows, and the sample gift (DECISIONS 130) // the kinds of outcome and their profile fields (DECISIONS 103)
  itemFramework?: Record<string, string>; // an item's own framework, where it differs from its category
  itemFrameworkSuggestions?: Record<string, string>; // suggested item frameworks, for a person to accept
  suggestions: Record<string, string>; // item id to suggested category id, for items not yet sorted
  live: boolean; // true when signed in from the CRM, false for the demo
  canPickup: boolean; testOrg?: boolean; canDashboard?: boolean; canCosts?: boolean; // canCosts false: partner costs and rates are not sent to this person, so the screens say so instead of showing empty fields (DECISIONS 457)
  // // the person may run a pick-up now; may see the Dashboard, so the Home doors that read its figures are shown (DECISIONS 359, absent: shown)
  run: RunInfo | null; // what the last pick-up did (live only)
  selectedItem: string; // item picked by tapping, waiting to be tapped onto a category ("" when none)
  pendingFiles?: string[]; // names of the export files chosen but not loaded yet (demo only)
  loadNote?: string; // what the last load of export files did, shown inside the load card (demo only)
  donorMatches?: import("../../modules/28-salesforce-import/donor-match").DonorMatch[]; // possible same donors, for staff who may upload (DECISIONS 403)
  attention?: AttentionItem[]; // everything that needs a person, open first (Module 4)
  audits?: AuditRecord[]; // batch audit history, newest first (live only)
  upload?: boolean; // the organisation takes uploaded export files, so the load card is shown even when signed in
  ownerNote?: string; // what the last owner sign-in attempt or account form said
  privileges?: { platform: import("../../modules/30-privileges/role-sets").SavedPrivileges; org: import("../../modules/30-privileges/role-sets").SavedPrivileges }; // the saved roles (DECISIONS 430), for the Users page
  superLinks?: import("../../modules/00-platform/super-handler").SuperSummary; // this organisation's super partners and the requests waiting for it (DECISIONS 437)
  incoming?: import("../../modules/31-super-partners/handover").IncomingBatch[]; incomingNote?: string; // gifts sent to this organisation as a super partner (DECISIONS 436)
  logins?: { email: string; name: string; role: string; partnerId?: string; funderId?: string; access?: string; grant?: string[]; deny?: string[]; exAreas?: number;  active?: boolean; lastSignIn?: string; photo?: string; mustChange?: boolean }[]; // the test sign-in accounts, only for a person who may change settings (DECISIONS 250)
  loading?: string; // what the load is doing right now ("" when idle), shown with a spinner (demo only)
}

// Text that came from the CRM is never trusted as HTML.
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export const categoryName = (categories: Category[], id: string) => categories.find((c) => c.id === id)?.name ?? (id === "default" ? "Default journey" : id);

// A category picker. `item` is the CRM item id that the choice applies to.
export const picker = (categories: Category[], item: string, current: string) =>
  `<select data-assign="${esc(item)}"><option value="">Choose category...</option>${categories.map((c) => `<option value="${c.id}"${c.id === current ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`;

// Rule (DECISIONS 131): an item with no workflow is unrouted. Its workflow is chosen here, and the item is moved into it. There is no category to choose.
export const workflowPicker = (v: View, item: string) =>
  `<select data-assign-wf="${esc(item)}" aria-label="Choose a workflow"><option value="">Choose a workflow...</option>${(v.frameworks ?? []).map((f) => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}</select>`;

export const metric = (value: number | string, label: string, cls = "") => `<div class="metric ${cls}"><b>${value}</b><span>${label}</span></div>`;

// Rule shown to staff: the instalment as "2 of 12" or "2 of Indefinitely". Blank for a one-off.
const instalment = (w: WorkOrder) => (w.instalmentNumber === "" ? `<span class="muted">One-off</span>` : `${esc(w.instalmentNumber)} of ${esc(w.instalmentCount)}`);

// The last pick-up, in plain words (live only).
export function liveBar(v: View): string {
  const r = v.run;
  if (!r) return `<div class="note">No pick-up has run yet. Work orders appear after the first pick-up from the CRM.</div>`;
  const when = esc(shortDateTime(r.at));
  return r.ok
    ? `<p class="muted">Last pick-up ${when} UTC: read ${r.rows} lines, ${r.created} new work orders, ${r.rerouted} routed, ${r.skipped} left out${r.issues.length ? `, ${r.issues.length} notice${r.issues.length === 1 ? "" : "s"}: ${esc(r.issues.slice(0, 3).join(" "))}${r.issues.length > 3 ? ` and ${r.issues.length - 3} more (see Needs attention)` : ""}` : ""}.</p>`
    : `<div class="note" style="background:var(--bad-bg)">The last pick-up (${when} UTC) did not finish: ${esc(r.error)} Earlier work orders are kept.</div>`;
}

// Demo only: nothing is saved until a person signs in (DECISIONS 334: with an email and password, like everyone else).
export const ownerCard = (v: View): string => `<div class="card"><h2>Not signed in: nothing is being saved</h2>
  <div class="note warnnote"><b>Everything on this page is forgotten when you refresh or open a new address.</b> Sign in to keep your work on the server, then load your files. Always use the same address, https://outcomes-beryl.vercel.app/app/, because the sign-in belongs to that address.</div>
  <div class="actions loadbox"><a class="primary" href="/app/">Go to the sign-in screen</a></div>
  ${v.ownerNote ? `<div class="note warnnote">${esc(v.ownerNote)}</div>` : ""}</div>`;

// What the address says after a sign-in or account form was sent: ?signin=wrong-login (email or password), ?account=<what to fix> (adding an account).
export function signinNote(search: string): string {
  const q = new URLSearchParams(search);
  if (q.get("signin") === "wrong-login") return "That email or password is not right. Try again.";
  if (q.get("signin") === "wait") return "Too many tries. Wait a few minutes and try again.";
  return (q.get("account") ?? "").slice(0, 160); // a message from the server, kept short so a made-up link cannot show a long text
}

// Demo only: load your own CRM export files. They are read in this browser and go nowhere else.
// Two steps so it is clear what happens: choose the files, then press the button.
export const loadCard = (v: View): string => `<div class="card"><h2>Use your own CRM export files</h2>
  ${introHtml(`Choose the Donation lines, Catalogue items and (optionally) Recurring plans, Catalogue prices and Legacy donations files from the CRM Export Centre, all at once, then press Load. The Legacy donations file lets a plan carried over from the old site show what it already paid there. ${v.live ? "They are read in this browser. Only the lines needed for work orders and the audit are sent to your saved data, with no contact details." : "They are read in this browser only. Nothing is uploaded or saved, so sign in above first if you want to keep the result."}`, "muted")}
  ${v.workOrders.length === 0 ? '<p class="up-tip"><b>Setting up before your first gift?</b> Choose the <b>Catalogue items</b> file on its own and press Load. Its items are kept so you can match them to workflows and benefits first. No gifts are needed yet.</p>' : ""}
  <div class="filebox"><input type="file" id="feedfile" aria-label="Choose the CRM export files" multiple accept=".csv,text/csv"${v.loading ? " disabled" : ""}></div>
  ${v.pendingFiles?.length ? `<p>Chosen: ${v.pendingFiles.map(esc).join(", ")}</p>` : ""}
  <div class="actions loadbox"><button class="primary" data-action="load-files"${v.loading ? " disabled" : ""}>Load the chosen files</button></div>
  ${v.loading ? `<div class="progress"><span class="spinner"></span><span>${esc(v.loading)}</span></div>` : ""}
  ${v.loadNote && !v.loading ? `<div class="note">${esc(v.loadNote)}</div>` : ""}</div>`;

// Who else the gift is credited to (agent, group, organisation), and a flag when there is no individual donor (DECISIONS 44). Empty when the feed has neither.
export const creditLine = (w: WorkOrder): string => {
  const chain = (w.credits ?? []).map((c) => `${c.role ? esc(c.role) + ": " : ""}${esc(c.name || c.id)}`).join(" › ");
  const flag = noIndividualDonor(w) && (w.credits?.length || w.supporterKind === "group") ? ` <span class="pill review">No individual donor</span>` : "";
  return chain || flag ? `<div class="muted">${chain ? "Credited: " + chain : ""}${flag}</div>` : "";
};

// Which work orders a list shows before the filter boxes apply. "main" is the Work orders page (by its tab); "a:<entry id>" is a Needs attention entry.
// Rule: the lines under an entry are found from the work orders themselves, so they always match what the page holds (DECISIONS 49).
export function listBase(v: View, id: string): WorkOrder[] {
  if (id === "main") {
    const reviewKeys = new Set(v.review.map((r) => r.key));
    return v.workOrders.filter((w) => (["all", "look", "manual", "waiting", "stopped", "attention"].includes(v.filter) ? w.status !== "excluded" : v.filter === "review" ? reviewKeys.has(w.key) && w.status !== "excluded" : w.status === v.filter));
  }
  const i = (v.attention ?? []).find((x) => `a:${x.id}` === id);
  return i ? attentionBase(v, i) : [];
}

// The work orders an Needs attention entry is about. Empty when the entry is not about particular work orders.
function attentionBase(v: View, i: AttentionItem): WorkOrder[] {
  if (i.kind === "unrouted") return v.workOrders.filter((w) => w.itemId === i.itemId && (w.status === "unrouted" || w.status === "excluded"));
  if (i.workOrderKey !== undefined) return v.workOrders.filter((w) => w.key === i.workOrderKey);
  // Import notes: the order reference notes are about lines with no reference, the instalment notes about recurring lines with no subscription.
  if (/order reference|transaction_ref/i.test(i.detail)) return v.workOrders.filter((w) => w.transactionRef === "");
  if (/instalment count/i.test(i.detail)) {
    // The note names the line ids ("Lines: 7320, 7702"). Without them, nothing can be shown.
    const ids = new Set(((/Lines: ([\d, ]+)/.exec(i.detail)?.[1] ?? "").match(/\d+/g)) ?? []);
    return v.workOrders.filter((w) => ids.has(w.key));
  }
  return [];
}

export const criteriaFor = (v: View, id: string): Criteria => (id === "main" ? v.criteria : v.scopeCriteria?.[id]) ?? NO_CRITERIA;

// The filter boxes above a list. Typing or choosing only redraws the list, never the boxes (main.ts), so typing is not interrupted.
export function filterBar(v: View, id: string, base: WorkOrder[]): string {
  const c = criteriaFor(v, id);
  const items = new Map<string, string>();
  for (const w of base) items.set(w.itemId, w.itemName);
  const opt = (value: string, label: string, cur: string) => `<option value="${esc(value)}"${value === cur ? " selected" : ""}>${esc(label)}</option>`;
  const d = `data-scope="${esc(id)}"`;
  return `<div class="card filters">
    <span class="searchbox">${SYM.search}<input type="search" data-f="text" ${d} placeholder="Search donor, item, reference, subscription" title="Search line id, order reference, supporter, item or subscription" aria-label="Search" value="${esc(c.text)}"></span>
    <select data-f="itemId" aria-label="Item" ${d}><option value="">All items</option>${[...items].sort((a, b) => a[1].localeCompare(b[1])).map(([k, name]) => opt(k, name, c.itemId)).join("")}</select>
    ${id === "main" ? "" : `<select data-f="status" ${d}>${opt("", "Any status", c.status)}${opt("unrouted", "Unrouted", c.status)}${opt("ready", "Ready", c.status)}${opt("excluded", "Excluded", c.status)}</select>`}
    <select data-f="legacy" aria-label="Legacy payments" ${d}>${opt("", "Legacy: included", c.legacy)}${opt("only", "Legacy only", c.legacy)}${opt("hide", "No legacy", c.legacy)}</select>
    <select data-f="kind" aria-label="Type of gift" ${d}>${opt("any", "All types", c.kind)}${opt("recurring", "Recurring", c.kind)}${opt("oneoff", "One-off", c.kind)}${opt("custom", "Custom amount", c.kind)}</select>
    <input type="date" data-f="from" ${d} value="${esc(c.from)}" title="Paid from" aria-label="Paid from">
    <input type="date" data-f="to" ${d} value="${esc(c.to)}" title="Paid to" aria-label="Paid to">
    <button data-action="clear-filters" data-scope="${esc(id)}" title="Clear the filters">Clear</button></div>`;
}

export const MAX_ROWS = 500; // the most rows drawn at once. The filter boxes narrow the rest.

// A list with its filter boxes and bulk exclude and restore. Used on the Work orders page and inside each Needs attention entry.
export function listBlock(v: View, id: string): string {
  const base = listBase(v, id);
  return `${filterBar(v, id, base)}<div class="card" data-list="${esc(id)}">${listHtml(v, id)}</div>`;
}

// The list itself (the part that is redrawn as you type or tick): the count, the bulk bar and the table.
export function listHtml(v: View, id: string): string {
  const base = listBase(v, id);
  const c = criteriaFor(v, id);
  const rows = filterWorkOrders(base, c);
  const shown = rows.slice(0, MAX_ROWS);
  const reviewKeys = new Set(v.review.map((r) => r.key));
  const picked = new Set(v.selected ?? []);
  const allTicked = shown.length > 0 && shown.every((w) => picked.has(w.key));
  const bulk = `<div class="bulkbar"><span><b>${picked.size}</b> selected</span>
    <button data-bulk="exclude"${picked.size ? "" : " disabled"}>Exclude selected</button><button data-bulk="restore"${picked.size ? "" : " disabled"}>Restore selected</button><button data-bulk="clear"${picked.size ? "" : " disabled"}>Clear selection</button></div>`;
  const note = `${isFiltering(c) ? `<p class="muted">Showing ${rows.length} of ${base.length}.</p>` : ""}${rows.length > MAX_ROWS ? `<p class="muted">Only the first ${MAX_ROWS} are drawn. Narrow the list with the filter boxes.</p>` : ""}`;
  if (base.length === 0) return `<div class="empty">No work orders in this list.</div>`;
  return `${bulk}${note}${
    rows.length === 0
      ? `<div class="empty">No work orders match the filters.</div>`
      : `<table><thead><tr><th><input type="checkbox" data-selall="${esc(id)}" title="Tick all shown"${allTicked ? " checked" : ""}></th><th>Reference</th><th>Supporter</th><th>Item</th><th>Instalment</th><th>Category</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${shown
          .map(
            (w) => `<tr><td><input type="checkbox" data-sel="${esc(w.key)}"${picked.has(w.key) ? " checked" : ""}></td>
            <td>${esc(w.transactionRef) || `<span class="muted">no reference</span>`}<div class="muted">Line ${esc(w.key)} · ${w.legacyUpload ? `${esc(shortDate(w.paidDate))} <span class="pill review" title="Uploaded from the old system. This date is the day it was loaded, not the real payment date.">Legacy upload</span>` : esc(shortDate(w.paidDate))}</div></td>
            <td>${esc(w.supporterName)}<div class="muted">${esc(w.supporterId)}${w.group ? " · " + esc(w.group) : ""}</div>${creditLine(w)}</td>
            <td>${esc(w.itemName)}${partsOf(w) > 1 ? `<div class="muted">${partsOf(w)} units${w.bundleQty && w.bundleQty > 1 ? ` (bundle of ${w.bundleQty}${w.quantity > 1 ? ` x ${w.quantity}` : ""})` : ""}</div>` : ""}</td><td>${instalment(w)}</td>
            <td>${w.status === "unrouted" ? workflowPicker(v, w.itemId) : esc(categoryName(v.categories, w.categoryId))}</td>
            <td>${w.status === "excluded" ? "" : `<span class="pill ${w.status === "unrouted" ? "unrouted" : "ready"}">${w.status === "unrouted" ? "Unrouted" : "Ready"}</span>`}${reviewKeys.has(w.key) ? ` <span class="pill review">Review</span>` : ""}${w.status === "excluded" ? `<span class="pill unrouted">Excluded</span><div class="muted">${esc(w.exclusion?.reason ?? "")}${w.exclusion ? ` (${esc(w.exclusion.by)}, ${esc(w.exclusion.at.slice(0, 10))})` : ""}</div>` : ""}</td>
            <td>${w.status === "excluded" ? `<button data-excl="${esc(w.key)}" data-excl-action="restore">Restore</button>` : w.status === "unrouted" || w.status === "ready" ? `<button data-excl="${esc(w.key)}" data-excl-action="exclude">Exclude</button>` : ""}</td></tr>`,
          )
          .join("")}</tbody></table>`
  }`;
}

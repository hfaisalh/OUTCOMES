/**
 * project-window.ts
 *
 * What it does: the project form (DECISIONS 76): a pop-up like the partner window, outside the page that is redrawn. Rule (DECISIONS 234): the list of people to enrol shows only those the chosen benefit can go to, and those that match what is typed.
 * Who calls it: app/windows/cluster-events.ts, app/main.ts (installProjectWindowEvents, once).
 * Depends on: app/state.ts, app/session/view.ts, app/projects/ and app/outcomes/outcome-change.ts.
 */

import { canAttach } from "./project-file-events";
import { canSeeCosts } from "../../modules/30-privileges/costs";
import { reportInputOf } from "../projects/report-input";
import { reportUi } from "./project-report-events";
import { projectOfOrder } from "../../modules/08-assignment/assignment";
import { originLabel, originsOf } from "../../modules/39-source-orders/origin";
import { removeThen } from "../shared/ask";
import { crmNamesOf, type GiftProject } from "../../modules/06-projects/projects";
import { itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import { projectFormHtml, readProjectForm } from "../projects/project-form";
import { clusterUi } from "../projects/clusters-tab";
import { type SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { dropWindow, putWindow } from "../shared/windows";
import { state } from "../state";
import { view } from "../session/view";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { showSaveAnswer } from "../shared/save-as-new";
import { draw } from "../draw/draw";
import { isPossibleMatch } from "../../modules/33-look-alike/look-alike";

// Rule (DECISIONS 234): the list of people to enrol shows only those the chosen benefit can go to (a person benefit, a household benefit), and those that match what is typed. An option that does not fit is hidden and cannot be chosen.
function filterEnrolList(): void {
  const ben = document.getElementById?.("en-ben") as HTMLSelectElement | null;
  if (!ben?.options) return; // not on the page, or the test page has no select
  const receiver = (document.getElementById("en-item") as HTMLSelectElement | null)?.selectedOptions?.[0]?.dataset.receiver ?? "";
  const q = ((document.getElementById("en-search") as HTMLInputElement | null)?.value ?? "").trim().toLowerCase();
  for (const o of [...ben.options]) {
    const fits = (receiver === "" || o.dataset.kind === receiver) && (q === "" || (o.dataset.text ?? "").includes(q));
    o.hidden = !fits;
    if (!fits) o.disabled = true; else o.disabled = o.dataset.ineligible === "1";
  }
  if (ben.selectedOptions[0]?.disabled || ben.selectedOptions[0]?.hidden) ben.selectedIndex = [...ben.options].findIndex((o) => !o.hidden && !o.disabled);
}
export function renderProjectWindow(error = "", draft?: Record<string, unknown>): void {
  const w = state.projectWin;
  if (!w.open) return;
  let root = document.getElementById("project-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "project-root";
    document.body.appendChild(root);
  }
  const existing = state.giftProjects.find((g) => g.id === w.id);
  const names = crmNamesOf(state.workOrders, state.giftProjects).filter((n) => n.giftProjectId === "").map((n) => ({ name: n.name, gifts: n.gifts })); // the CRM names no project has yet, to link a new project to
  putWindow(root, projectFormHtml((draft ?? existing ?? {}) as Partial<GiftProject>, w.id, { crmNames: names, partners: state.projects, diary: state.diary, distributions: state.distributions, canAttach: canAttach(), ...(state.live() && existing ? { reports: { input: reportInputOf(w.id), kind: reportUi.kind, month: reportUi.month, ...(state.completions[w.id] ? { completion: state.completions[w.id] } : {}), canSeeCosts: canSeeCosts(state.me?.perms ?? []), currency: state.workOrders.find((x) => x.currency)?.currency ?? "", error: "", note: reportUi.note, evidence: state.evidence, projectId: w.id, ...(existing.folderLink ? { folderLink: existing.folderLink } : {}) } } : {}), paidBy: originLabel(originsOf(state.workOrders.filter((x) => projectOfOrder(x, state.giftProjects)?.id === w.id))), today: view().today ?? new Date().toISOString().slice(0, 10), items: view().flaggedItems.map((i) => ({ id: i.id, name: i.name })), people: { institute: { giftProjects: state.giftProjects, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, allocations: state.allocations, assignments: state.assignments.records, payments: state.workOrders, itemNames: Object.fromEntries(state.workOrders.map((w) => [w.itemId, w.itemName])), partnerNames: Object.fromEntries(state.projects.map((p) => [p.id, p.name])) }, beneficiaries: state.beneficiaries.records, enrolments: state.enrolments.records, allocations: state.allocations.records, stock: state.allocations.stock ?? [], stockItemIds: view().flaggedItems.filter((i) => { const r = itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, i.id, i.name); return !!r && (r.first === "gift" || r.receiver === "none"); }).map((i) => i.id), receivers: Object.fromEntries(view().flaggedItems.map((i) => [i.id, itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, i.id, i.name)?.receiver ?? ""])) } }, error, w.tab ?? "details"));
  filterEnrolList();
}
function closeProjectWindow(): void {
  clusterUi.node = ""; clusterUi.adding = ""; clusterUi.nodeTab = "details"; // the next project opens on its list of clusters
  state.projectWin = { open: false, id: "" };
  dropWindow(document.getElementById("project-root"));
}

// --- Saving ---
// Rule (DECISIONS 461): when the name looks like another project's, the answer is a question with a "Save as new" button, which sends the same save again as a different project.
function saveProject(allowSimilar: boolean): void {
  const root = document.getElementById("project-root");
  if (!root) return;
  void outcomeChange({ action: "save-gift-project", giftProjectId: state.projectWin.id, profile: readProjectForm(root), ...(allowSimilar ? { allowSimilar: true } : {}) }).then(() => {
    if (lastError() !== "") return showSaveAnswer(document.getElementById("pr-error"), lastError(), () => saveProject(true));
    closeProjectWindow();
  });
}

// --- The events ---
export function installProjectWindowEvents(): void {
  document.addEventListener("input", (e) => { if ((e.target as HTMLElement | null)?.id === "en-search") filterEnrolList(); });
  document.addEventListener("change", (e) => { if ((e.target as HTMLElement | null)?.id === "en-item") filterEnrolList(); });
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest("[data-pj]") as HTMLElement | null;
    if (!el) return;
    const what = el.dataset.pj;
    if (what === "new") { state.projectWin = { open: true, id: "" }; return renderProjectWindow(); }
    if (what === "open") { state.projectWin = { open: true, id: el.dataset.id ?? "", ...(el.dataset.tab === "diary" ? { tab: "diary" as const } : {}) }; return renderProjectWindow(); } // a row of the Waiting for card opens the project on its Diary
    // A new project from a CRM name: the form opens with that name filled in and ticked.
    if (what === "from-name") { state.projectWin = { open: true, id: "" }; return renderProjectWindow("", { name: el.dataset.name ?? "", partnerIds: [], itemIds: (el.dataset.items ?? "").split(",").filter((x) => x !== "") }); }
    // Create the project at once from a CRM name, offering the benefits seen on its gifts. Vendors are added afterwards.
    // Rule (DECISIONS 461): if the name looks like a project already made, the form opens with the question, so the person can link the name to that project or save it as new.
    if (what === "create-now") {
      const profile = { name: el.dataset.name ?? "", crmName: el.dataset.name ?? "", partnerIds: [], itemIds: (el.dataset.items ?? "").split(",").filter((x) => x !== "") };
      return void outcomeChange({ action: "save-gift-project", giftProjectId: "", profile }).then(() => {
        const answer = lastError();
        if (!isPossibleMatch(answer)) return;
        state.message = ""; // the question is put in the form, not above the page
        draw();
        state.projectWin = { open: true, id: "" };
        renderProjectWindow("", profile);
        showSaveAnswer(document.getElementById("pr-error"), answer, () => saveProject(true));
      });
    }
    // A vendor moves up or down in the priority order: the row moves in the form, and the order is read back from the form when it is saved.
    if (what === "vup" || what === "vdown") {
      const row = el.closest(".pf-vendor") as HTMLElement | null;
      const sib = what === "vup" ? row?.previousElementSibling : row?.nextElementSibling;
      if (row && sib) (what === "vup" ? sib.before(row) : sib.after(row));
      return;
    }
    if (what === "tab") { state.projectWin = { ...state.projectWin, tab: el.dataset.tab === "clusters" ? "clusters" : el.dataset.tab === "diary" ? "diary" : el.dataset.tab === "distributions" ? "distributions" : el.dataset.tab === "reports" ? "reports" : "details" }; return renderProjectWindow(); }
    if (what === "cancel") return closeProjectWindow();
    const root = document.getElementById("project-root");
    if (!root) return;
    if (what === "remove") {
      removeThen(state.giftProjects.find((x) => x.id === state.projectWin.id)?.name ?? "this project", () => void outcomeChange({ action: "remove-gift-project", giftProjectId: state.projectWin.id }).then(() => closeProjectWindow()));
      return;
    }
    if (what === "save") {
      saveProject(false);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.projectWin.open) closeProjectWindow();
    const row = (e.target as HTMLElement).closest?.(".rowlink[data-pj]") as HTMLElement | null;
    if (row && e.key === "Enter") { state.projectWin = { open: true, id: row.dataset.id ?? "" }; renderProjectWindow(); }
  });
}

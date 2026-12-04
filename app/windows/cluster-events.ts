/**
 * cluster-events.ts
 *
 * What it does: the Clusters tab of the project window (DECISIONS 158, 161, 162): each button or field is one request on the project's clusters, applied on the server when live and in the browser in the demo.
 * Who calls it: app/windows/project-window.ts (redraws), app/events/change-events.ts (clusterRequestThen) and app/main.ts (installClusterEvents, once).
 * Depends on: app/outcomes/outcome-change.ts, app/windows/project-window.ts and app/projects/clusters-tab.ts.
 */

import { removeThen } from "../shared/ask";
import { placeOfWindow } from "../beneficiaries/beneficiary-window";
import { placeOf } from "../shared/place-picker";
import { clusterStateOf } from "../../modules/06-projects/clusters";
import { closedClusters, clusterUi } from "../projects/clusters-tab";
import { state } from "../state";
import { lastError, setLastError, outcomeChange } from "../outcomes/outcome-change";
import { renderProjectWindow } from "./project-window";

const clusterRequest = (body: Record<string, unknown>): void => void outcomeChange({ ...body, giftProjectId: state.projectWin.id }).then(() => { clusterUi.notice = ""; renderProjectWindow(lastError()); });
// The same, and a short "Saved." shows when it worked, so a person can see that a Save did something.
export const clusterRequestThen = (notice: string, body: Record<string, unknown>): void => void outcomeChange({ ...body, giftProjectId: state.projectWin.id }).then(() => { clusterUi.notice = lastError() === "" ? notice : ""; renderProjectWindow(lastError()); });
// A change of view only (open a folder, go into a cluster): it clears any old message, so a stale error does not stay on the screen.
const clusterView = (): void => { setLastError(""); clusterUi.notice = ""; renderProjectWindow(); };

// --- The events ---
export function installClusterEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-cl]") as HTMLElement | null;
    if (!b || !state.projectWin.open) return;
    const val = (i: string) => (document.getElementById(i) as HTMLInputElement | null)?.value ?? "";
    const id = b.dataset.id ?? "";
    switch (b.dataset.cl) {
      case "toggle": if (closedClusters.has(id)) closedClusters.delete(id); else closedClusters.add(id); return clusterView();
      case "expand-all": closedClusters.clear(); return clusterView();
      case "collapse-all": { const gp = state.giftProjects.find((g) => g.id === state.projectWin.id); const all = clusterStateOf(gp?.levels, gp?.clusters); for (const c of all.clusters) if (all.clusters.some((x) => x.parentId === c.id)) closedClusters.add(c.id); return clusterView(); }
      case "sub-open": closedClusters.delete(id); clusterUi.adding = id; return clusterView(); // the folder opens so the new sub cluster shows
      case "sub-cancel": clusterUi.adding = ""; return clusterView();
      case "goto": clusterUi.node = id; clusterUi.adding = ""; clusterUi.nodeTab = "details"; return clusterView(); // "" goes back to the tree
      case "enr-add": return clusterRequestThen("Enrolled.", { action: "enr-add", beneficiaryId: val("en-ben"), clusterId: id, itemId: val("en-item"), role: val("en-role") });
      case "enr-end": return clusterRequestThen("Enrolment ended.", { action: "enr-end", id });
      case "stock-add": return clusterRequestThen("Parked outcome added.", { action: "alc-stock-add", clusterId: id, itemId: val("st-item"), partnerId: val("st-partner"), name: val("st-name") });
      case "stock-rm": return removeThen("this parked outcome", () => clusterRequestThen("Parked outcome removed.", { action: "alc-stock-remove", id }));
      case "node-tab": clusterUi.nodeTab = b.dataset.tab === "inside" ? "inside" : b.dataset.tab === "people" ? "people" : b.dataset.tab === "outcomes" ? "outcomes" : b.dataset.tab === "received" ? "received" : "details"; clusterUi.adding = ""; return clusterView();
      case "node-save": return clusterRequestThen("Saved.", { action: "cluster-set", clusterId: id, name: val("cn-name"), label: val("cn-label"), place: val("cn-place"), ...placeOfWindow(), roles: val("cn-roles"), status: val("cn-status"), ...(document.getElementById("cn-partner") ? { partnerId: val("cn-partner") } : {}), ...(document.getElementById("cn-site") ? { atSite: val("cn-site") } : {}), ...(document.getElementById("cn-capacity") ? { capacity: val("cn-capacity") } : {}) });
      case "cluster-add": { // Rule: capacity belongs to the master cluster only, so a sub cluster is sent none.
        if (id === "") return clusterRequest({ action: "cluster-add", name: val("cl-tname"), label: val("cl-tlabel"), parentId: "", place: val("cl-tplace"), ...placeOf("cl-t"), capacity: val("cl-tcap") });
        closedClusters.delete(id);
        clusterUi.adding = "";
        return clusterRequest({ action: "cluster-add", name: val("cl-sname"), label: val("cl-slabel"), parentId: id, place: val("cl-splace"), ...placeOf("cl-s") });
      }
      case "cluster-add-b": closedClusters.delete(id); return clusterRequest({ action: "cluster-add", name: val("cl-bname"), label: val("cl-blabel"), parentId: id, place: val("cl-bplace"), ...placeOf("cl-b") });
      case "cluster-rm": return removeThen("this cluster", () => clusterRequest({ action: "cluster-remove", clusterId: id }), "A cluster that still has people or outcomes in it is not removed.");
    }
  });
  // Moving an enrolment to another cluster of the project, from the list on its row.
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.dataset?.cl !== "enr-move" || !state.projectWin.open || t.value === "") return;
    clusterRequestThen("Moved.", { action: "enr-move", id: t.dataset.id ?? "", clusterId: t.value });
  });
  // The search box on a long list hides the rows that do not match. Nothing is saved.
  document.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement | null;
    if (t?.id !== "cl-search") return;
    const q = t.value.trim().toLowerCase();
    document.querySelectorAll<HTMLElement>("tr[data-find]").forEach((r) => { r.hidden = q !== "" && !(r.dataset.find ?? "").includes(q); });
  });
}

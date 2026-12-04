/**
 * project-clicks.ts
 *
 * What it does: the buttons that match CRM names to projects, add levels, types, places and beneficiaries, give IDs, release a place and remove unused outcomes (DECISIONS 65 to 76).
 * Who calls it: app/events/page-clicks.ts.
 * Depends on: app/outcomes/outcome-change.ts and app/state.ts.
 */

import { state } from "../state";
import { outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";
import { NEXT } from "./next";
import { askSure, removeThen } from "../shared/ask";

export function projectClicks(el: HTMLElement, action: string | undefined): unknown {
  // Matching a CRM project name to a project (DECISIONS 67).
  if (action === "assign-crm") return void outcomeChange({ action: "assign-crm-name", name: el.dataset.name, giftProjectId: el.dataset.project });
  if (action === "assign-crm-all") {
    const pairs = JSON.parse(el.dataset.pairs ?? "[]") as [string, string][];
    void (async () => { for (const [name, projectId] of pairs) await outcomeChange({ action: "assign-crm-name", name, giftProjectId: projectId }); })();
    return;
  }
  // Projects (DECISIONS 65).
  if (["add-level", "remove-level", "add-type", "remove-type", "add-node", "remove-node", "add-beneficiaries"].includes(action ?? "")) {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
    const pid = (state.projects.find((p) => p.id === state.openProject) ?? state.projects[0])?.id ?? "";
    if (action === "add-level") void outcomeChange({ action: "add-level", projectId: pid, name: val("pj-level"), parentId: val("pj-level-parent") });
    if (action === "remove-level") removeThen("this level", () => outcomeChange({ action: "remove-level", projectId: pid, levelId: el.dataset.id }));
    if (action === "add-type") void outcomeChange({ action: "add-type", projectId: pid, name: val("pj-type-name"), levelId: val("pj-type-level"), frameworkId: val("pj-type-fw"), groupingIds: [...document.querySelectorAll(".pj-type-group:checked")].map((i) => (i as HTMLInputElement).value) });
    if (action === "remove-type") removeThen("this beneficiary type", () => outcomeChange({ action: "remove-type", projectId: pid, typeId: el.dataset.id }));
    if (action === "add-node") void outcomeChange({ action: "add-node", projectId: pid, levelId: val("pj-node-level"), parentId: val("pj-node-parent"), name: val("pj-node-name"), field: val("pj-node-loc") !== "" ? "Location" : "", fieldValue: val("pj-node-loc") });
    if (action === "remove-node") removeThen("this location or group", () => outcomeChange({ action: "remove-node", nodeId: el.dataset.id }));
    if (action === "add-beneficiaries") void outcomeChange({ action: "add-beneficiaries", projectId: pid, typeId: val("pj-ben-type"), frameworkId: val("pj-ben-fw"), nodeId: val("pj-ben-node"), groupIds: [...document.querySelectorAll(".pj-ben-group")].filter((i) => !(i as HTMLElement).hidden).map((i) => (i as HTMLSelectElement).value).filter((x) => x !== ""), name: val("pj-ben-name"), count: Number(val("pj-ben-count") || 1) });
    return;
  }
  if (action === "add-outcomes") {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
    void outcomeChange({ action: "add", name: val("oc-name"), count: Number(val("oc-count") || 1), type: val("oc-type"), cohort: val("oc-cohort"), frameworkId: val("oc-fw") });
    return;
  }
  // Beneficiaries made before partners existed (DECISIONS 73).
  if (action === "adopt-legacy") return void outcomeChange({ action: "adopt-legacy", projectId: (document.getElementById("al-adopt") as HTMLSelectElement | null)?.value ?? "" });
  if (action === "clear-legacy") {
    void askSure("Remove the beneficiaries that are not in a partner and release their gifts? The gifts can then be allocated again. This cannot be undone.", "Remove them").then((yes) => { if (yes) void outcomeChange({ action: "clear-legacy" }); });
    return;
  }
  // Add beneficiaries from the Beneficiaries page: a partner, a name, a number and how they are sponsored (DECISIONS 72, 76).
  if (action === "ben-add") {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
    if (val("ben-partner") === "") { state.message = "Choose the partner first."; return draw(); }
    state.benFilter = { ...state.benFilter, partner: val("ben-partner") };
    return void outcomeChange({ action: "add-beneficiaries", projectId: val("ben-partner"), typeId: "", name: val("ben-name"), count: Number(val("ben-count") || 1), frameworkId: val("ben-fw"), nodeId: "" });
  }
  // Give every beneficiary of the open partner that has no ID the next number (DECISIONS 75).
  if (action === "assign-refs") {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
    return void outcomeChange({ action: "assign-refs", projectId: el.dataset.partner ?? state.openProject, prefix: val("pj-ref-prefix"), start: Number(val("pj-ref-start") || 1) });
  }
  // A manager approves releasing a place that has been unpaid beyond the grace days (DECISIONS 74).
  if (action === "approve-release") return void outcomeChange({ action: "approve-release", commitmentKey: el.dataset.key });
  if (action === "remove-unused") {
    const ids = (el.dataset.ids ?? "").split(",").filter((x) => x !== "");
    if (ids.length > 0) void askSure(`Remove ${ids.length} outcome${ids.length === 1 ? "" : "s"} that hold no commitments? This cannot be undone.`, `Remove ${ids.length}`).then((yes) => { if (yes) void outcomeChange({ action: "remove-many", ids }); });
    return;
  }
  return NEXT;
}

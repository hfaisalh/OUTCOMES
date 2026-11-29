/**
 * setup-clicks.ts
 *
 * What it does: the buttons of the setup pages: workflows (add, standard ones, suggest, copy, merge, remove, apply), categories, and the two demo buttons that make the pretend CRM change.
 * Who calls it: app/events/page-clicks.ts.
 * Depends on: app/state.ts, app/session/ and app/outcomes/outcome-change.ts.
 */

import { type FeedRow } from "../../modules/01c-crm-connector/feed";
import { addCategory, addFramework, resolveFrameworkId, duplicateFramework, frameworkByItem } from "../../modules/02-project-rules/categories";
import { saveConfig } from "../shared/api";
import { mergeWorkflow, addStarterWorkflows, assignToWorkflow, linkStarterTypes, removeWorkflow, suggestWorkflowFor } from "../../modules/02-project-rules/workflows";
import { state } from "../state";
import { refresh, reloadLive, setupNow, afterConfig, featureOn } from "../session/live";
import { view } from "../session/view";
import { outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";
import { NEXT } from "./next";

export function setupClicks(el: HTMLElement, action: string | undefined): unknown {
  // Framework templates (DECISIONS 59).
  if (action === "add-framework") {
    const r = addFramework(state.frameworks, (document.getElementById("newfw") as HTMLInputElement).value);
    state.frameworks = r.value;
    state.message = r.error ?? "";
    if (!r.error) afterConfig(false);
  }
  // The standard workflows with their outcome types and tasks (DECISIONS 130). Nothing already there is replaced.
  if (action === "add-starters") {
    const r = addStarterWorkflows(state.frameworks, state.outcomeTypes);
    state.frameworks = r.frameworks;
    state.message = r.added.length ? `Added ${r.added.join(", ")}. Choose a workflow for each item below.` : "The standard workflows are already there.";
    if (state.live()) {
      void (async () => {
        try {
          await saveConfig({ categories: state.categories, itemMap: state.itemCategories, frameworks: state.frameworks, itemFramework: state.itemFramework });
          await outcomeChange({ action: "ot-starters" });
          if (featureOn("templates")) await outcomeChange({ action: "tpl-starters" }); // the library is there for the new workflows to find (DECISIONS 351)
          await reloadLive();
        } catch (e) {
          state.message = e instanceof Error ? e.message : "Could not save.";
        }
        draw();
      })();
    } else {
      state.outcomeTypes = linkStarterTypes(r.types, state.frameworks.map((f) => f.id));
      if (featureOn("templates")) void outcomeChange({ action: "tpl-starters" });
      draw();
    }
  }
  // Suggest a workflow for each item that has none, from its name (DECISIONS 130). A person's own choices are kept.
  if (action === "suggest-workflows") {
    const ids = state.frameworks.map((f) => f.id);
    let setup = setupNow();
    for (const i of view().flaggedItems) if (resolveFrameworkId(setup, i.id) === "") { const w = suggestWorkflowFor(i.name, ids); if (w !== "") setup = assignToWorkflow(setup, i.id, w).value; }
    state.categories = setup.categories; state.itemCategories = setup.itemMap; state.itemFramework = setup.itemFramework;
    afterConfig(false);
  }
  if (action === "dup-framework" && el.dataset.id) {
    state.frameworks = duplicateFramework(state.frameworks, el.dataset.id).value;
    afterConfig(false);
  }
  // Merge a workflow into another (DECISIONS 188): its items move, each keeps its own units per beneficiary, and the emptied workflow is removed.
  if (action === "merge-framework" && el.dataset.id) {
    const into = (document.getElementById("wf-merge-to") as HTMLSelectElement | null)?.value ?? "";
    const r = mergeWorkflow(setupNow(), state.itemUnits, el.dataset.id, into);
    if (r.error) { state.message = r.error; return draw(); }
    const { setup, itemUnits, moved } = r.value;
    state.categories = setup.categories; state.itemCategories = setup.itemMap; state.itemFramework = setup.itemFramework; state.frameworks = setup.frameworks;
    state.workflowSel = { ...state.workflowSel, id: into };
    void (async () => {
      for (const [id, units] of Object.entries(itemUnits)) if (state.itemUnits[id] !== units) await outcomeChange({ action: "item-units", itemId: id, units });
      afterConfig();
      state.message = `Merged: ${moved} item${moved === 1 ? "" : "s"} moved, and the old workflow removed.`;
      draw();
    })();
    return;
  }
  if (action === "remove-framework" && el.dataset.id) {
    const r = removeWorkflow(setupNow(), el.dataset.id);
    state.message = r.error ?? "";
    if (!r.error) {
      state.frameworks = r.value.frameworks;
      state.categories = r.value.categories;
      state.workflowSel = { ...state.workflowSel, id: state.workflowSel.id === el.dataset.id ? "" : state.workflowSel.id };
      afterConfig(false);
    }
  }
  // Move work orders already made to the framework that now applies to their item (DECISIONS 64).
  if (action === "apply-frameworks") {
    const fw = frameworkByItem(setupNow());
    if (state.live()) {
      void (async () => {
        try {
          const r = await saveConfig({ categories: state.categories, itemMap: state.itemCategories, frameworks: state.frameworks, itemFramework: state.itemFramework, reapply: true });
          await reloadLive();
          state.message = `${r.reapplied ?? 0} work order${r.reapplied === 1 ? "" : "s"} moved to the workflow that now applies.`;
        } catch (e) {
          state.message = e instanceof Error ? e.message : "Could not save.";
        }
        draw();
      })();
    } else {
      const moved = state.workOrders.filter((w) => w.status !== "excluded" && fw[w.itemId] !== undefined && w.frameworkId !== fw[w.itemId]);
      state.workOrders = state.workOrders.map((w) => (w.status !== "excluded" && fw[w.itemId] !== undefined ? { ...w, frameworkId: fw[w.itemId] as string } : w));
      state.message = `${moved.length} work order${moved.length === 1 ? "" : "s"} moved to the workflow that now applies.`;
    }
  }
  if (action === "suggest-item-frameworks") {
    state.itemFramework = { ...state.itemFramework, ...view().itemFrameworkSuggestions };
    afterConfig(false);
  }
  if (action === "add-category") {
    const r = addCategory(state.categories, (document.getElementById("newcat") as HTMLInputElement).value);
    state.categories = r.value;
    state.message = r.error ?? "";
    if (!r.error) afterConfig(false);
  }
  // Demo: a new paid line appears in the CRM. It is a copy of an existing flagged line with new ids.
  if (action === "demo-new") {
    const copy = { ...(state.feedRows.find((r) => r["line_id"] === "L004") as FeedRow), line_id: `L${900 + state.feedRows.length}`, transaction_ref: `T${2000 + state.feedRows.length}`, supporter_name: "Sample Supporter H", supporter_id: "D107" };
    state.feedRows = [...state.feedRows, copy];
    refresh();
  }
  // Demo: the CRM changes an amount after the work order exists. It is held for review, not applied.
  if (action === "demo-change") {
    state.feedRows = state.feedRows.map((r) => (r["line_id"] === "L002" ? { ...r, amount: "99" } : r));
    refresh();
  }
  return NEXT;
}

/**
 * change-events.ts
 *
 * What it does: the one listener for fields that change: priority switches, the require-ID setting, tick boxes, the file box, and every setting of the workflows, categories, partners and projects pages. Rule: only a field the page knows about causes a redraw.
 * Who calls it: app/main.ts, once (installChangeEvents).
 * Depends on: app/state.ts, app/session/, app/outcomes/outcome-change.ts and app/events/filter-events.ts.
 */

import { setPriority } from "./priority";
import { type BenFilter } from "../beneficiaries/beneficiaries-page";
import { renameCategory, renameFramework, setCategoryFramework, setItemFramework, setKeywords, updateTemplate, type FrameworkTemplate } from "../../modules/02-project-rules/categories";
import { landingPage } from "../menu";
import { state } from "../state";
import { featureOn, permissions, afterConfig, sortItem } from "../session/live";
import { outcomeChange } from "../outcomes/outcome-change";
import { listShownKeys, redrawLists } from "../session/lists";
import { draw } from "../draw/draw";
import { renderGiftWindow } from "../windows/gift-window";
import { clusterRequestThen } from "../windows/cluster-events";
import { onFilterInput } from "./filter-events";

export function installChangeEvents(): void {
  document.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset?.f) return onFilterInput(e);
    // The Priority switches (DECISIONS 285): a gift in its window, and a parked outcome in its row.
    if (el.dataset?.giftPriority !== undefined) return void setPriority([el.dataset.giftPriority], el.checked).then(() => { renderGiftWindow(); });
    if (el.dataset?.stockPriority !== undefined) return clusterRequestThen(el.checked ? "Marked as priority: gifts take it first." : "Priority taken away.", { action: "alc-stock-priority", id: el.dataset.stockPriority, priority: el.checked });
    // The setting that places gifts only on beneficiaries that have an ID (DECISIONS 75).
    if (el.dataset?.paystall !== undefined) return void outcomeChange({ action: "set-pay-rule", key: "stallGifts", value: el.checked });
    if (el.dataset?.paydonors !== undefined) return void outcomeChange({ action: "set-pay-rule", key: "autoDonors", value: el.checked });
    if (el.dataset?.payjoin !== undefined) return void outcomeChange({ action: "set-pay-rule", key: "joinParts", value: el.checked });
    if (el.dataset?.requireRef !== undefined) return void outcomeChange({ action: "set-require-ref", on: el.checked });
    // Tick boxes: one work order, or all shown in a list. Only the lists are redrawn.
    if (el.dataset?.sel !== undefined) {
      state.selected = el.checked ? [...new Set([...state.selected, el.dataset.sel])] : state.selected.filter((k) => k !== el.dataset.sel);
      return redrawLists();
    }
    // Tick a whole gift: every payment it holds (DECISIONS 77).
    if (el.dataset?.selGift !== undefined) {
      const keys = (el.dataset.keys ?? "").split(" ").filter((k) => k !== "");
      state.selected = el.checked ? [...new Set([...state.selected, ...keys])] : state.selected.filter((k) => !keys.includes(k));
      return redrawLists();
    }
    if (el.dataset?.selall !== undefined) {
      const scope = el.dataset.selall;
      const shown = listShownKeys(scope);
      state.selected = el.checked ? [...new Set([...state.selected, ...shown])] : state.selected.filter((k) => !shown.includes(k));
      return redrawLists();
    }
    const t = e.target as HTMLSelectElement;
    if (t.id === "feedfile") {
      state.pendingFiles = [...((t as unknown as HTMLInputElement).files ?? [])];
      state.loadNote = "";
      return draw();
    }
    // Rule: only a field the page knows about causes a redraw. Any other field (the sign-in box, for example)
    // must be left alone, because a redraw would wipe what was typed and replace the button the person is about to press.
    const known = t.id === "role" || t.dataset.assign !== undefined || !!t.dataset.rename || !!t.dataset.tpl || !!t.dataset.fwrename || t.dataset.catfw !== undefined || t.dataset.itemfw !== undefined || !!t.dataset.keywords || t.dataset.pjOpen !== undefined || t.dataset.levelParent !== undefined || t.dataset.placeSelect !== undefined || t.dataset.grace !== undefined || t.dataset.payrule !== undefined || t.dataset.ref !== undefined || t.dataset.crmProject !== undefined || t.dataset.setPlace !== undefined || t.dataset.setGroup !== undefined || t.dataset.benf !== undefined;
    if (!known) return;
    // A level moved under another, or to the top (DECISIONS 71).
    if (t.dataset.levelParent !== undefined) return void outcomeChange({ action: "move-level", projectId: state.openProject, levelId: t.dataset.levelParent, parentId: t.value });
    if (t.dataset.placeSelect !== undefined) {
      if (t.value.startsWith("partner:")) void outcomeChange({ action: "allocate-in-partner", commitmentKey: t.dataset.placeSelect, projectId: t.value.slice(8) });
      else if (t.value !== "") void outcomeChange({ action: "allocate-in-node", commitmentKey: t.dataset.placeSelect, nodeId: t.value });
      return;
    }
    if (t.dataset.payrule !== undefined) return void outcomeChange({ action: "set-pay-rule", key: t.dataset.payrule, value: t.value === "" ? null : Number(t.value) });
    if (t.dataset.grace !== undefined) return void outcomeChange({ action: "set-grace", days: Number(t.value) });
    if (t.dataset.renewal !== undefined) return void outcomeChange({ action: "set-renewal", days: Number(t.value) });
    if (t.dataset.ref !== undefined) return void outcomeChange({ action: "set-ref", outcomeId: t.dataset.ref, ref: t.value });
    // A CRM name put in a project, or in none (DECISIONS 76).
    if (t.dataset.crmProject !== undefined) return void outcomeChange({ action: "assign-crm-name", name: t.dataset.crmProject, giftProjectId: t.value });
    // A beneficiary allocated afterwards in a place, or in a group of a kind (DECISIONS 76).
    if (t.dataset.setPlace !== undefined) return void outcomeChange({ action: "set-place", outcomeId: t.dataset.setPlace, nodeId: t.value });
    if (t.dataset.setGroup !== undefined) return void outcomeChange({ action: "set-group", outcomeId: t.dataset.setGroup, levelId: t.dataset.level, groupId: t.value });
    // The filters on the Beneficiaries page.
    if (t.dataset.benf !== undefined) {
      state.benFilter = { ...state.benFilter, [t.dataset.benf]: t.value } as BenFilter;
      return draw();
    }
    if (t.dataset.pjOpen !== undefined) {
      state.openProject = t.value;
      return draw();
    }
    if (t.id === "role") {
      state.roleId = t.value;
      state.page = landingPage(permissions(), featureOn) ?? state.page;
    } else if (t.dataset.assign !== undefined && t.value !== "") {
      sortItem(t.dataset.assign, t.value);
    } else if (t.dataset.rename) {
      const r = renameCategory(state.categories, t.dataset.rename, t.value);
      state.categories = r.value;
      state.message = r.error ?? "";
      if (!r.error) afterConfig(false);
    } else if (t.dataset.fwrename) {
      const r = renameFramework(state.frameworks, t.dataset.fwrename, t.value);
      state.frameworks = r.value;
      state.message = r.error ?? "";
      if (!r.error) afterConfig(false);
    } else if (t.dataset.tpl && t.dataset.tplid) {
      // One setting of one framework template. Empty "how an instalment counts" clears it.
      const field = t.dataset.tpl;
      const value = field === "unitsPerBeneficiary" ? Number(t.value) : field === "instalment" && t.value === "" ? undefined : t.value;
      state.frameworks = updateTemplate(state.frameworks, t.dataset.tplid, { [field]: value } as Partial<FrameworkTemplate>);
      afterConfig(false);
    } else if (t.dataset.catfw !== undefined) {
      state.categories = setCategoryFramework(state.categories, state.frameworks, t.dataset.catfw, t.value);
      afterConfig(false);
    } else if (t.dataset.itemfw !== undefined) {
      state.itemFramework = setItemFramework(state.itemFramework, state.frameworks, t.dataset.itemfw, t.value);
      afterConfig(false);
    } else if (t.dataset.keywords) {
      state.categories = setKeywords(state.categories, t.dataset.keywords, t.value);
      afterConfig(false);
    }
    draw();
  });
}

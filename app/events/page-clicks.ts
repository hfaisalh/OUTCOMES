/**
 * page-clicks.ts
 *
 * What it does: the main click listener of the shell: tap to sort, remove a category, mark a needs-attention entry, exclude or restore gifts, the top bar menus, page and filter buttons, sign-in and sign-out, refresh, load files and the pick-up. The setup and project buttons are in their own files and are asked one after another.
 * Who calls it: app/main.ts, once (installPageClicks).
 * Depends on: app/state.ts, app/session/, app/outcomes/outcome-change.ts, app/events/project-clicks.ts and app/events/setup-clicks.ts.
 */

import { viewAsFunder } from "../shared/api";
import { giftKeysOfPayments } from "../gifts/gifts-page";
import { NO_CRITERIA, type Criteria } from "../../modules/01c-crm-connector/filter";
import { acceptSuggestions, removeCategory } from "../../modules/02-project-rules/categories";
import { signOut, switchOrg, runPickupNow } from "../shared/api";
import { handlePartnerAction, switchView } from "../portal/partner-session";
import { trendsAction } from "../dashboard/trends-session";
import { areasAction } from "../dashboard/areas-session";
import { type PageId } from "../menu";
import { type Filter } from "../shared/pages";
import { renderAreasWindow } from "../dashboard/areas-window";
import { state, saveMenuCollapsed } from "../state";
import { markAttention } from "./mark-attention";
import { setPriority } from "./priority";
import { refresh, reloadLive, afterConfig, sortItem } from "../session/live";
import { view } from "../session/view";
import { outcomeChange } from "../outcomes/outcome-change";
import { redrawLists } from "../session/lists";
import { loadFiles } from "../session/load-files";
import { fitFlow, draw } from "../draw/draw";
import { NEXT } from "./next";
import { projectClicks } from "./project-clicks";
import { setupClicks } from "./setup-clicks";
import { askSure } from "../shared/ask";

export interface PageClickDeps { applyExclusion: (keys: string[], restoring: boolean, reason: string) => unknown }

// --- Clicks on lists and the top bar ---
function listClicks(target: HTMLElement, deps: PageClickDeps): unknown {
  // Tap to sort: tap an item, then tap the category (or unsorted) it should go to. Same result as dragging.
  const zone = target.closest("[data-drop]") as HTMLElement | null;
  const chipEl = target.closest("[data-item]") as HTMLElement | null;
  if (chipEl) {
    state.selectedItem = state.selectedItem === chipEl.dataset.item ? "" : (chipEl.dataset.item as string);
    return draw();
  }
  if (zone && state.selectedItem !== "") {
    sortItem(state.selectedItem, zone.dataset.drop as string);
    state.selectedItem = "";
    return draw();
  }
  const rm = target.closest("[data-remove]") as HTMLElement | null;
  if (rm) {
    const r = removeCategory(state.categories, state.itemCategories, rm.dataset.remove as string);
    state.categories = r.categories;
    state.itemCategories = r.map;
    afterConfig();
    return draw();
  }
  // Needs attention: is a new plan the same sponsorship carried on (DECISIONS 383)?
  const cont = target.closest("[data-cont]") as HTMLElement | null;
  if (cont) {
    void outcomeChange({ action: "plan-continuation", oldSub: cont.dataset.old ?? "", newSub: cont.dataset.new ?? "", same: cont.dataset.cont === "yes" })
      .then(() => { const said = state.message; return state.live() ? reloadLive().then(() => { state.message = said; }) : undefined; })
      .then(draw);
    return;
  }
  // Needs attention: Yes to a whole listed group (DECISIONS 398). The pairs are the ones on the button, so nothing that appears later is answered.
  const all = target.closest("[data-cont-all]") as HTMLElement | null;
  if (all) {
    const pairs = JSON.parse(all.dataset.contAll ?? "[]") as [string, string][];
    void askSure(`Answer Yes to these ${pairs.length} questions? Each new plan carries on the earlier one.`, `Yes to all ${pairs.length}`, false).then((yes) => { if (!yes) return;
    void outcomeChange({ action: "plan-continuation-many", pairs })
      .then(() => { const said = state.message; return state.live() ? reloadLive().then(() => { state.message = said; }) : undefined; })
      .then(draw); });
    return;
  }
  // Needs attention: mark an entry reviewed or reopen it. Saved on the server.
  const attn = target.closest("[data-attn]") as HTMLElement | null;
  if (attn && attn.dataset.attn) {
    void markAttention(attn.dataset.attn, attn.dataset.attnAction === "reopen" ? "reopen" : "review");
    return;
  }
  // Exclude or restore work orders: one (its own button) or all ticked (the bulk bar). A reason is asked for once.
  const excl = target.closest("[data-excl]") as HTMLElement | null;
  const bulk = target.closest("[data-bulk]") as HTMLElement | null;
  if (excl || bulk) {
    const how = bulk?.dataset.bulk;
    if (how === "clear") {
      state.selected = [];
      return redrawLists();
    }
    // Priority for every ticked gift (DECISIONS 288): the ticked payments are turned into the gifts they belong to.
    if (how === "priority-on" || how === "priority-off") {
      const keys = giftKeysOfPayments(view(), state.selected);
      if (keys.length === 0) { state.message = "None of the ticked gifts can be given priority."; return draw(); }
      return void setPriority(keys, how === "priority-on").then(() => { state.selected = []; draw(); });
    }
    const restoring = (excl ? excl.dataset.exclAction : how) === "restore";
    const keys = excl ? [excl.dataset.excl as string] : [...state.selected];
    if (keys.length === 0) return;
    const reason = restoring ? "" : window.prompt(`Why exclude ${keys.length === 1 ? "this work order" : `these ${keys.length} work orders`}? (kept on file, you can restore later)`) ?? "";
    if (!restoring && reason.trim() === "") return;
    void deps.applyExclusion(keys, restoring, reason);
    return;
  }
  // Needs attention: jump to the matching lines in Work orders.
  const viewItem = target.closest("[data-view-item]") as HTMLElement | null;
  const viewKey = target.closest("[data-view-key]") as HTMLElement | null;
  if (viewItem || viewKey) {
    state.criteria = { ...NO_CRITERIA, ...(viewItem ? { itemId: viewItem.dataset.viewItem as string } : { text: viewKey?.dataset.viewKey as string }) };
    state.filter = viewItem ? "unrouted" : "all";
    state.page = "work-orders";
    return draw();
  }
  // The top bar icon menus: one click opens, another closes, and a click anywhere else closes it.
  const menuBtn = target.closest("[data-menu]") as HTMLElement | null;
  if (menuBtn) { state.topMenu = state.topMenu === menuBtn.dataset.menu ? "" : (menuBtn.dataset.menu as "settings" | "user"); return draw(); }
  if (state.topMenu !== "" && !target.closest(".pop")) { state.topMenu = ""; draw(); }
  return NEXT;
}

// --- Page, filter and session buttons ---
function sessionClicks(el: HTMLElement, action: string | undefined): unknown {
  if (action === "clear-filters") {
    const scope = el.dataset.scope ?? "main";
    if (scope === "main") { state.criteria = { ...NO_CRITERIA }; state.giftColFilters = {}; state.giftFiltOpen = ""; state.giftKeys = null; }
    else state.scopeCriteria = { ...state.scopeCriteria, [scope]: { ...NO_CRITERIA } };
  }
  if (action === "clear-filter") {
    // Removes one filter chip on its own (DECISIONS 215): that filter goes back to "any", the others stay.
    const k = el.dataset.key as keyof Criteria | undefined;
    const scope = el.dataset.scope ?? "main";
    if (k && k in NO_CRITERIA && scope === "main") state.criteria = { ...state.criteria, [k]: NO_CRITERIA[k] };
  }
  if (action === "view-as") return void switchView(el.dataset["partner"] ?? "");
  if (action === "view-as-funder") return void viewAsFunder(el.dataset["funder"] ?? "").then(() => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/")).catch((e: unknown) => (globalThis as { alert?: (m: string) => void }).alert?.(e instanceof Error ? e.message : "Could not switch the view."));
  if (action === "switch-org") return void switchOrg(el.dataset["org"] ?? "").then(() => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/")).catch((e) => { state.message = e instanceof Error ? e.message : "Could not switch organisation."; draw(); });
  if (action?.startsWith("tr-")) return trendsAction(action, el, draw);
  if (action?.startsWith("ar-")) return void areasAction(action, el, outcomeChange, () => { draw(); renderAreasWindow(); });
  if (action?.startsWith("pt-")) return void handlePartnerAction(action, el, state.partnerSlice, (slice) => { state.partnerSlice = slice; }, draw);
  if (action === "show-signin") { state.topMenu = ""; state.gate = "signin"; return draw(); }
  if (action === "change-password") { state.topMenu = ""; state.gate = "password"; return draw(); }
  if (action === "toggle-menu") { state.menuCollapsed = !state.menuCollapsed; saveMenuCollapsed(state.menuCollapsed); draw(); setTimeout(fitFlow, 260); return; } // the page widens after the menu's own slide
  if (action === "sign-out") {
    void signOut().finally(() => (globalThis as { location?: { assign(u: string): void } }).location?.assign("/app/"));
    return;
  }
  if (action === "refresh") {
    if (state.live()) return void reloadLive().then(draw);
    refresh();
  }
  return NEXT;
}

function dataClicks(el: HTMLElement, action: string | undefined): unknown {
  if (action === "load-files") {
    // Rule: read the file box itself if the list of chosen files is empty, so the button works either way.
    const box = document.getElementById("feedfile") as HTMLInputElement | null;
    const chosen = state.pendingFiles.length ? state.pendingFiles : [...(box?.files ?? [])];
    if (chosen.length === 0) {
      state.loadNote = "Choose the files first, using the box above, then press Load.";
      return draw();
    }
    void loadFiles(chosen);
    return;
  }
  if (action === "pickup-now") {
    state.message = "Running the pick-up...";
    void runPickupNow()
      .then(async (r) => {
        await reloadLive();
        state.message = r.skipped ?? (r.ok ? `Pick-up finished: ${r.created} new, ${r.rerouted} routed.` : `The pick-up did not finish: ${r.error}`);
      })
      .catch((e) => (state.message = e instanceof Error ? e.message : "The pick-up failed."))
      .then(draw);
  }
  if (action === "accept-suggestions") {
    state.itemCategories = acceptSuggestions(state.itemCategories, view().suggestions);
    afterConfig();
  }
  return NEXT;
}

// --- The listener ---
export function installPageClicks(deps: PageClickDeps): void {
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (listClicks(target, deps) !== NEXT) return;
    const el = target.closest("[data-page],[data-filter],[data-action]") as HTMLElement | null;
    if (!el) return;
    if (el.dataset.page) { if (state.page !== el.dataset.page) state.message = ""; state.page = el.dataset.page as PageId; state.topMenu = ""; } // a note about one page (for example "Sample setup loaded") does not follow the person to the next
    if (el.dataset.filter) state.filter = el.dataset.filter as Filter;
    const action = el.dataset.action;
    if (sessionClicks(el, action) !== NEXT) return;
    if (dataClicks(el, action) !== NEXT) return;
    if (projectClicks(el, action) !== NEXT) return;
    if (setupClicks(el, action) !== NEXT) return;
    draw();
  });
}

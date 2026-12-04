/**
 * gift-place-events.ts
 *
 * What it does: takes a person to where a gift is worked on (DECISIONS 512) when they press a Stage pill, the "go there" button of the gift window, or a row of a Gifts list opened from the Dashboard: it changes the page and opens the window the place names (the batch on Confirmation, the gift on Progress, on a chosen tab).
 * Who calls it: loaded by app/main.ts, which registers the listeners once. Depends on: the shared state, the Progress window's state and the shell's draw.
 * Data flow: data-goto (the page), data-goto-batch, data-goto-prg and data-goto-tab on the element pressed -> state.page, state.cnfWin, prgUi.key, state.winTabs -> one draw.
 */

import { prgUi } from "../allocation/progress-window-session";
import type { PageId } from "../menu";
import { shell } from "../shell";
import { state } from "../state";

// --- Go to the place ---
function go(el: HTMLElement): void {
  const d = el.dataset;
  state.giftWin.key = ""; state.giftWin.log = false; // the gift window, if open, gives way to the place
  state.page = d["goto"] as PageId;
  state.cnfWin.id = d["gotoBatch"] ?? "";
  prgUi.key = d["gotoPrg"] ?? "";
  if (d["gotoPrg"] && d["gotoTab"]) state.winTabs["prg"] = { subject: d["gotoPrg"], tab: d["gotoTab"] };
  shell.draw();
}

// --- Events ---
// Rule: the listeners are added only where there is a page, so this file can be loaded in a test.
const page = (globalThis as { document?: Document }).document;
// A row that goes somewhere still lets its tick box, drop-downs and other buttons do their own work.
const own = (t: HTMLElement, el: HTMLElement): boolean => el.tagName === "TR" && t.closest("input,select,a,details,button:not([data-goto])") !== null;

page?.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const el = t.closest?.("[data-goto]") as HTMLElement | null;
  if (el && !own(t, el)) go(el);
});
page?.addEventListener("keydown", (e) => {
  const row = (e.target as HTMLElement | null)?.closest?.("tr[data-goto]") as HTMLElement | null;
  if (row && e.key === "Enter" && e.target === row) go(row);
});

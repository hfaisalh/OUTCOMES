/**
 * outcome-window-events.ts
 *
 * What it does: opens, draws and closes an outcome's own window (DECISIONS 498). A row of the Outcomes list opens it; Close, Escape or a press outside closes it.
 * Who calls it: app/draw/draw.ts (renderOutcomeWindow, after every draw) and app/main.ts (installOutcomeWindow, once).
 * Depends on: the screen state, the View, app/beneficiaries/outcome-window.ts and the shared window helpers.
 * Data flow: a press sets which outcome is open and asks for a draw. The window is drawn outside the page from the same View, so it follows every change.
 *
 * Rule: a press on a tick box, a drop-down, a button or a link inside the row does its own job and does not open the window.
 */

import { outcomeWindowHtml } from "../beneficiaries/outcome-window";
import { dropWindow, putWindow } from "../shared/windows";
import { view } from "../session/view";
import { ensureVisible } from "../timeline/timeline-load";
import { state } from "../state";
import { renderGiftWindow } from "./gift-window";

const win = { ref: "" };

export function renderOutcomeWindow(): void {
  let root = document.getElementById("outcome-root");
  if (win.ref === "") return dropWindow(root);
  const html = outcomeWindowHtml(view(), win.ref);
  if (html === "") { win.ref = ""; return dropWindow(root); }
  if (!root) { root = document.createElement("div"); root.id = "outcome-root"; document.body.appendChild(root); }
  const scroll = root.querySelector?.(".pf-body")?.scrollTop ?? 0;
  putWindow(root, html);
  const body = root.querySelector?.(".pf-body");
  if (body) body.scrollTop = scroll;
  ensureVisible(root); // its history asks the server for who took each step, once
}

export function installOutcomeWindow(): void {
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const close = t.closest?.("[data-outcome-close]") as HTMLElement | null;
    if (close && (close.dataset["outcomeClose"] !== "overlay" || t === close)) { win.ref = ""; return renderOutcomeWindow(); }
    // A funding gift opens in the gift's own window, on top of this one.
    const gift = t.closest?.("[data-ow-gift]") as HTMLElement | null;
    if (gift) { state.giftWin.key = gift.dataset["owGift"] ?? ""; state.giftWin.log = false; return renderGiftWindow(); }
    const open = t.closest?.("[data-outcome-open]") as HTMLElement | null;
    if (open && !t.closest("input,select,button,a,details")) { win.ref = open.dataset["outcomeOpen"] ?? ""; renderOutcomeWindow(); }
  });
  document.addEventListener("keydown", (e) => {
    const row = (e.target as HTMLElement | null)?.closest?.("tr[data-outcome-open]") as HTMLElement | null;
    if (row && e.key === "Enter" && e.target === row) { win.ref = row.dataset["outcomeOpen"] ?? ""; return renderOutcomeWindow(); }
    // Escape closes it, unless a gift opened from it is on top: that one closes first.
    if (e.key === "Escape" && win.ref !== "" && !document.querySelector("#gift-root .pf-overlay")) { win.ref = ""; renderOutcomeWindow(); }
  });
}

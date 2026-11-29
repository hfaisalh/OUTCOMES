/**
 * gift-window.ts
 *
 * What it does: the gift details window (DECISIONS 78): a pop-up outside the redrawn page, drawn again from the new state after every change, and closed by itself when the gift is no longer there. Motion (DECISIONS 220): it eases in when it opens and out when it closes.
 * Who calls it: app/draw/draw.ts (renderGiftWindow) and app/main.ts (installGiftWindow, once).
 * Depends on: app/state.ts, app/session/view.ts, app/gifts/gifts-page.ts and app/shared/windows.ts.
 */

import { giftDetailHtml } from "../gifts/gifts-page";
import { partnerKeys } from "../portal/partner-session";
import { reducedMotion } from "../shared/windows";
import { state } from "../state";
import { view } from "../session/view";
import { draw } from "../draw/draw";
import { ensureVisible } from "../timeline/timeline-load";
import { forgetWindowTab } from "../shared/window-tabs-events";

// A pop-up outside the redrawn page. It is drawn again from the new state after every change, and closes itself when the gift is no longer there.
// Motion (DECISIONS 220): the window eases in when it OPENS and out when it closes, and is not replayed when it is redrawn after a change inside it.
// Rule: exits are shorter than entrances, only transform and opacity move, and a person who asks the system for less motion gets none.
let giftClosing: ReturnType<typeof setTimeout> | undefined;
export function renderGiftWindow(): void {
  let root = document.getElementById("gift-root");
  if (state.giftWin.key === "") {
    state.giftWin.log = false;
    forgetWindowTab("gift"); // the next gift starts on its first tab (DECISIONS 354)
    if (!root || root.innerHTML === "" || giftClosing !== undefined) return;
    if (reducedMotion()) { root.innerHTML = ""; return; }
    root.classList.add("gw-out");
    giftClosing = setTimeout(() => { giftClosing = undefined; if (state.giftWin.key === "") root!.innerHTML = ""; root!.classList.remove("gw-out"); }, 130);
    return;
  }
  if (!root) {
    root = document.createElement("div");
    root.id = "gift-root";
    document.body.appendChild(root);
  }
  // Opening again while it is still closing cancels the close, so the animation can always be interrupted.
  if (giftClosing !== undefined) { clearTimeout(giftClosing); giftClosing = undefined; root.classList.remove("gw-out"); root.innerHTML = ""; }
  const opening = root.innerHTML === "";
  const html = giftDetailHtml(view(), state.giftWin.key, state.giftWin.log);
  if (html === "") state.giftWin.key = "";
  root.innerHTML = html;
  root.classList.toggle("gw-in", opening && html !== "" && !reducedMotion());
  ensureVisible(root); // the History inside the window asks the server for who took each step, once (DECISIONS 353)
}

// --- Its clicks and keys ---
export function installGiftWindow(): void {
  document.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    // The small log window inside the gift window.
    const lg = t.closest("[data-gift-log]") as HTMLElement | null;
    if (lg && (lg.dataset.giftLog !== "overlay" || t === lg)) { state.giftWin.log = lg.dataset.giftLog === "open"; return renderGiftWindow(); }
    const close = t.closest("[data-gift-close]") as HTMLElement | null;
    if (close && (close.dataset.giftClose !== "overlay" || t === close)) { state.giftWin.key = ""; state.giftWin.log = false; return renderGiftWindow(); }
    // A click on a row opens it, unless the click was on a tick box, a drop-down or a button of its own.
    const open = t.closest("[data-gift-open]") as HTMLElement | null;
    if (open && !t.closest("input,select,button:not(.gi-open),a,details")) { state.giftWin.key = open.dataset.giftOpen ?? ""; state.giftWin.log = false; renderGiftWindow(); }
  });
  document.addEventListener("keydown", (e) => {
    // A row opens with Enter too, since the info button at its end is gone (DECISIONS 109).
    const row = (e.target as HTMLElement | null)?.closest?.("tr[data-gift-open]") as HTMLElement | null;
    if (row && e.key === "Enter" && !(e.target as HTMLElement).closest("input,select,button,a")) { state.giftWin.key = row.dataset.giftOpen ?? ""; state.giftWin.log = false; renderGiftWindow(); return; }
    if (state.gate === "partner") partnerKeys(e, draw);
    if (e.key !== "Escape" || state.giftWin.key === "") return;
    if (state.giftWin.log) state.giftWin.log = false; else state.giftWin.key = "";
    renderGiftWindow();
  });
}

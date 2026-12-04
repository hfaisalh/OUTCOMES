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
import { fitLists } from "../shared/list-height";
import { docksAt } from "./gift-dock";

// A pop-up outside the redrawn page. It is drawn again from the new state after every change, and closes itself when the gift is no longer there.
// Motion (DECISIONS 220): the window eases in when it OPENS and out when it closes, and is not replayed when it is redrawn after a change inside it.
// Rule: exits are shorter than entrances, only transform and opacity move, and a person who asks the system for less motion gets none.
let giftClosing: ReturnType<typeof setTimeout> | undefined;

// --- The side panel (DECISIONS 495) ---
// Rule: on the Gifts page, on a screen wide enough for both, the gift opens as a panel at the right and the list stays in use at the left. Anywhere else, and on a narrower screen, it is the pop-up it always was.
function dockNow(root: HTMLElement | null): void {
  const on = docksAt(state.page, (globalThis as { innerWidth?: number }).innerWidth ?? 0, state.gate) && state.giftWin.key !== "";
  if (!document.documentElement?.classList) return; // a test page has no such thing
  root?.classList.toggle("gw-dock", on);
  const was = document.documentElement.classList.contains("has-gift-dock");
  document.documentElement.classList.toggle("has-gift-dock", on);
  // The row of the open gift is marked, so the eye finds it in the list.
  document.querySelectorAll?.("tr[data-gift-open]").forEach((r) => { const mine = on && (r as HTMLElement).dataset["giftOpen"] === state.giftWin.key; r.classList.toggle("gw-sel", mine); if (mine) r.setAttribute("aria-current", "true"); else r.removeAttribute("aria-current"); });
  if (was !== on) fitLists(); // the list has more or less room now
}
// Up and Down move to the gift above or below while the panel is open.
function stepGift(by: number): boolean {
  const rows = [...document.querySelectorAll<HTMLElement>("main.content tr[data-gift-open]")];
  const at = rows.findIndex((r) => r.dataset["giftOpen"] === state.giftWin.key), next = rows[at + by];
  if (at < 0 || !next) return false;
  state.giftWin.key = next.dataset["giftOpen"] ?? ""; state.giftWin.log = false;
  renderGiftWindow();
  next.scrollIntoView?.({ block: "nearest" });
  return true;
}

export function renderGiftWindow(): void {
  let root = document.getElementById("gift-root");
  if (state.giftWin.key === "") {
    state.giftWin.log = false;
    forgetWindowTab("gift"); // the next gift starts on its first tab (DECISIONS 354)
    dockNow(root);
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
  dockNow(root);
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
    // In the side panel, Up and Down walk the list (not while typing in a box).
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && document.documentElement.classList.contains("has-gift-dock") && !(e.target as HTMLElement).closest?.("input,select,textarea,[contenteditable]") && stepGift(e.key === "ArrowDown" ? 1 : -1)) { e.preventDefault(); return; }
    if (e.key !== "Escape" || state.giftWin.key === "") return;
    if (state.giftWin.log) state.giftWin.log = false; else state.giftWin.key = "";
    renderGiftWindow();
  });
}

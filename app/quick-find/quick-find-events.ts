/**
 * quick-find-events.ts
 *
 * What it does: opens and runs the quick find (DECISIONS 539): Ctrl and K (Command and K on a Mac), or the magnifier in the top bar, opens it; typing narrows the list; the arrows move; Enter or a press opens the page; Esc closes it.
 * Who calls it: app/main.ts, once. Depends on: find.ts, quick-find-window.ts, the menu (app/menu.ts) and the signed-in person's permissions (app/session/live.ts).
 * Data flow: a key or a press -> the dialog (a native <dialog>, outside the page so a redraw does not close it) -> a press on a line carries data-page, which app/events/page-clicks.ts turns into the page.
 *
 * Rules:
 * - Rule: it opens only inside the product (where the menu is), never on the sign-in page or a partner's or funder's own screens.
 * - Rule: the shortcut does nothing while another window is open over the page, so it never hides a form a person is filling in.
 * - Rule: focus goes back to where it was when the quick find closes without a choice.
 */

import { menuEntries } from "../menu";
import { featureOn, permissions } from "../session/live";
import { findPlaces, placesOf, type Place } from "./find";
import { placesHtml, quickFindHtml } from "./quick-find-window";

// --- State of the one open window ---
let box: HTMLDialogElement | null = null;
let places: Place[] = [];
let found: Place[] = [];
let active = 0;
let cameFrom: HTMLElement | null = null;

// --- Drawing the list again ---
function redraw(): void {
  const list = box?.querySelector<HTMLElement>("#qf-list"), input = box?.querySelector<HTMLInputElement>("#qf-in");
  if (!list || !input) return;
  list.innerHTML = placesHtml(found, active);
  input.setAttribute("aria-activedescendant", found.length ? `qf-o-${active}` : "");
  list.querySelector<HTMLElement>(".qf-line.on")?.scrollIntoView?.({ block: "nearest" });
}

// --- Opening and closing ---
function close(giveFocusBack: boolean): void {
  if (!box) return;
  const was = cameFrom;
  box.close(); box.remove(); box = null; cameFrom = null;
  if (giveFocusBack) was?.focus?.();
}

export function openQuickFind(): void {
  if (box || typeof document === "undefined") return;
  if (!document.querySelector(".side .nav")) return; // Rule: only inside the product
  if (document.querySelector("dialog[open]")) return; // Rule: never over another window
  places = placesOf(menuEntries(permissions(), featureOn));
  if (!places.length) return;
  found = findPlaces("", places); active = 0;
  cameFrom = document.activeElement as HTMLElement | null;
  box = document.createElement("dialog");
  box.className = "qf";
  box.setAttribute("aria-label", "Quick find");
  box.innerHTML = quickFindHtml(found);
  document.body.append(box);
  if (typeof box.showModal !== "function") { box.remove(); box = null; return; }
  box.showModal();
  const input = box.querySelector<HTMLInputElement>("#qf-in");
  input?.focus();

  input?.addEventListener("input", () => { found = findPlaces(input.value, places); active = 0; redraw(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (found.length) { active = (active + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length; redraw(); }
    } else if (e.key === "Enter") {
      e.preventDefault();
      box?.querySelector<HTMLElement>(`[data-qf-line="${active}"]`)?.click();
    }
  });
  // A press on a line bubbles to the page's own click handler, which opens the page. Here the window only closes itself.
  box.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest?.("[data-qf-line]")) close(false);
    else if (t.closest?.('[data-qf="close"]') || t === box) close(true); // the Esc button, or a press outside the box
  });
  box.addEventListener("cancel", (e) => { e.preventDefault(); close(true); }); // the Esc key
}

// --- The shortcut and the top-bar button ---
export function installQuickFind(): void {
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key?.toLowerCase() === "k") {
      if (!document.querySelector(".side .nav")) return; // leave the browser's own shortcut alone outside the product
      e.preventDefault();
      if (box) close(true); else openQuickFind();
    }
  });
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest?.("[data-quick-find]")) openQuickFind();
  });
}

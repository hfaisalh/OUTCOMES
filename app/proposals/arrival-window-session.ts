/**
 * arrival-window-session.ts
 *
 * What it does: opens and closes the window of one waiting funder payment (DECISIONS 513) and draws it outside the page, so it eases in once and a redraw does not lose it. A click on a line of "Funder payments waiting" opens it; Close, Esc or a click outside it closes it; counting the payment closes it, since the payment no longer waits.
 * Who calls it: app/draw/draw.ts, after every draw (renderArrivalWindow). Depends on: the shell, the window helpers (shared/windows.ts) and the window drawing (arrival-window.ts).
 * Data flow: a click sets arrivalUi.id and draws; the window is drawn from the current View.
 */

import { shell } from "../shell";
import { dropWindow, putWindow } from "../shared/windows";
import { arrivalWindowHtml } from "./arrival-window";

export const arrivalUi = { id: "" };

export function renderArrivalWindow(): void {
  let root = document.getElementById("arv-root");
  if (arrivalUi.id === "") return dropWindow(root);
  const html = arrivalWindowHtml(shell.view(), arrivalUi.id);
  if (html === "") { arrivalUi.id = ""; return dropWindow(root); }
  if (!root) { root = document.createElement("div"); root.id = "arv-root"; document.body.appendChild(root); }
  const chosen = (root.querySelector?.("select[name=proposalId]") as HTMLSelectElement | null)?.value; // keep the proposal a person picked
  putWindow(root, html);
  const sel = root.querySelector?.("select[name=proposalId]") as HTMLSelectElement | null;
  if (sel && chosen && [...sel.options].some((o) => o.value === chosen)) sel.value = chosen;
}

// Rule: the listeners are added only where there is a page, so this file can be loaded in a test.
const page = (globalThis as { document?: Document }).document;

page?.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const close = t.closest?.("[data-arvclose]") as HTMLElement | null;
  if (close && (close.dataset["arvclose"] !== "overlay" || t === close)) { arrivalUi.id = ""; shell.draw(); return; }
  const open = t.closest?.("[data-arvwin]") as HTMLElement | null;
  if (open) { arrivalUi.id = open.dataset["arvwin"] ?? ""; shell.draw(); }
});
page?.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && arrivalUi.id !== "") { arrivalUi.id = ""; shell.draw(); return; }
  const row = (e.target as HTMLElement).closest?.("tr[data-arvwin]") as HTMLElement | null;
  if (row && e.key === "Enter" && e.target === row) { arrivalUi.id = row.dataset["arvwin"] ?? ""; shell.draw(); }
});

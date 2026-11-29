/**
 * cnf-window.ts
 *
 * What it does: the Confirmation window of one batch, drawn outside the page. It is drawn again after every answer, keeping the scroll place, and closes itself if the batch is gone.
 * Who calls it: app/draw/draw.ts.
 * Depends on: app/state.ts, app/session/view.ts and app/allocation/confirmation-window.ts.
 */

import { confirmationWindowHtml } from "../allocation/confirmation-window";
import { dropWindow, putWindow } from "../shared/windows";
import { state } from "../state";
import { view } from "../session/view";

// The Confirmation window of one batch, drawn outside the page. It is drawn again after every answer, keeping the scroll place, and closes itself if the batch is gone.
export function renderCnfWindow(): void {
  let root = document.getElementById("cnf-root");
  if (state.cnfWin.id === "") return dropWindow(root);
  if (!root) { root = document.createElement("div"); root.id = "cnf-root"; document.body.appendChild(root); }
  const html = confirmationWindowHtml(view(), state.cnfWin.id);
  if (html === "") { state.cnfWin.id = ""; return dropWindow(root); }
  const scroll = root.querySelector?.(".pf-body")?.scrollTop ?? 0;
  putWindow(root, html);
  const body = root.querySelector?.(".pf-body");
  if (body) body.scrollTop = scroll;
}

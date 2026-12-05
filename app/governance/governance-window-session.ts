/**
 * governance-window-session.ts
 *
 * What it does: draws the open Governance window (a due diligence file, a mandate or a call, DECISIONS 515) outside the page, so it eases in once and a redraw after a save keeps it, its tab and its scroll place. It closes itself when its record is gone.
 * Who calls it: app/draw/draw.ts, after every draw (renderGovWindow). Depends on: the shell, the shared state (who is signed in), the window helpers and governance-windows.ts.
 * Data flow: govUi.win says which record is open; the window is drawn from the current View.
 */

import { shell } from "../shell";
import { dropWindow, putWindow } from "../shared/windows";
import { state } from "../state";
import { govUi } from "./governance-state";
import { governanceWindowHtml } from "./governance-windows";

export function renderGovWindow(): void {
  let root = document.getElementById("gov-root");
  if (govUi.win.kind === "") return dropWindow(root);
  const html = governanceWindowHtml(shell.view(), govUi, state.me?.name ?? "You");
  if (html === "") { govUi.win = { kind: "", id: "" }; return dropWindow(root); }
  if (!root) { root = document.createElement("div"); root.id = "gov-root"; document.body.appendChild(root); }
  const keep = [...(root.querySelectorAll?.(".pf-body") ?? [])].map((b) => b.scrollTop);
  putWindow(root, html);
  [...(root.querySelectorAll?.(".pf-body") ?? [])].forEach((b, i) => { b.scrollTop = keep[i] ?? 0; });
}

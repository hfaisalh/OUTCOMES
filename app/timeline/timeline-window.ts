/**
 * timeline-window.ts
 *
 * What it does: the History window for one outcome (DECISIONS 353): a pop-up with the outcome's timeline, opened from the History button on a row of the Outcomes page or from a link in another history. A gift and a beneficiary show their history inside their own windows; an outcome has none, so it gets this one.
 * Who calls it: app/main.ts (through the events file, timeline-events.ts) and the Outcomes page. Depends on: the state, the View, the card and the loader, and the window helpers (app/shared/windows.ts).
 * Data flow: state.timelineUi.window.id says which outcome; the window is drawn from the View again after every change, and closed when the id is empty.
 */

import { dropWindow, putWindow } from "../shared/windows";
import { view } from "../session/view";
import { esc } from "../shared/pages";
import { state } from "../state";
import { timelineCard } from "./timeline-card";
import { ensureVisible } from "./timeline-load";

export function renderTimelineWindow(): void {
  const id = state.timelineUi.window.id;
  let root = document.getElementById("tl-root");
  if (id === "") { dropWindow(root); return; }
  if (!root) { root = document.createElement("div"); root.id = "tl-root"; document.body.appendChild(root); }
  putWindow(root, `<div class="pf-overlay" data-tl-close="overlay"><div class="pf-box" role="dialog" aria-modal="true" aria-label="History of outcome ${esc(id)}">
    <header role="none"><h2>History <span class="muted">outcome ${esc(id)}</span></h2><button type="button" data-tl-close="x">Close</button></header>
    <div class="pf-body compact">${timelineCard(view(), "outcome", id)}</div>
    <footer><button type="button" data-tl-close="x">Close</button></footer></div></div>`);
  ensureVisible(root);
}

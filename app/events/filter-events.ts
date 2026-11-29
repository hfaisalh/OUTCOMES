/**
 * filter-events.ts
 *
 * What it does: the filter boxes of the Gifts page and of the Needs attention entries. Rule: only the list is redrawn, never the boxes, so typing is never interrupted. Also the pie that follows the units number (DECISIONS 133).
 * Who calls it: app/main.ts, once (installFilterEvents), and app/events/change-events.ts (onFilterInput).
 * Depends on: app/state.ts, app/session/view.ts and app/gifts/gifts-page.ts.
 */

import { giftListHtml, giftMetricsHtml } from "../gifts/gifts-page";
import { NO_CRITERIA, type Criteria } from "../../modules/01c-crm-connector/filter";
import { unitPie } from "../setup/workflows-page";
import { listBlock, listHtml } from "../shared/pages";
import { state } from "../state";
import { view } from "../session/view";

// The filter boxes (Work orders page and inside Needs attention entries). Rule: only the list is redrawn, never the boxes, so typing is never interrupted.
export function onFilterInput(e: Event): void {
  const t = e.target as HTMLInputElement | HTMLSelectElement;
  const field = t.dataset?.f;
  if (!field) return;
  const scope = t.dataset.scope ?? "main";
  if (scope === "main") state.criteria = { ...state.criteria, [field]: t.value } as Criteria;
  else state.scopeCriteria = { ...state.scopeCriteria, [scope]: { ...(state.scopeCriteria[scope] ?? NO_CRITERIA), [field]: t.value } as Criteria };
  const list = document.querySelector(`[data-list="${scope}"]`);
  if (list) list.innerHTML = scope === "main" ? giftListHtml(view()) : listHtml(view(), scope);
  const tiles = scope === "main" ? document.querySelector('[data-list="main-metrics"]') : null;
  if (tiles) tiles.innerHTML = giftMetricsHtml(view());
}

export function installFilterEvents(): void {
  // Opening an entry's lines in Needs attention draws them then (they are not drawn while closed).
  document.addEventListener("toggle", (e) => {
    const el = e.target as HTMLElement;
    const id = el.dataset?.attnOpen;
    if (!id) return;
    const open = (el as HTMLDetailsElement).open;
    state.openAttn = open ? [...new Set([...state.openAttn, id])] : state.openAttn.filter((x) => x !== id);
    const slot = el.querySelector(`[data-lazy="a:${id}"]`);
    if (slot && open && slot.innerHTML === "") slot.innerHTML = listBlock(view(), `a:${id}`);
  }, true);
  document.addEventListener("input", onFilterInput);
  // Rule (DECISIONS 133): the pie follows the units number on every keystroke. Only the pie is redrawn, so the field keeps focus. The number is saved when the field is left.
  document.addEventListener("input", (e) => {
    const t = e.target as HTMLInputElement | null;
    if (t?.dataset?.wfShares === undefined) return;
    const n = Math.floor(Number(t.value));
    if (!(n >= 1 && n <= 100)) return;
    const pie = document.getElementById?.("wf-pie"); const note = document.getElementById?.("wf-pie-note");
    if (pie) pie.innerHTML = unitPie(n);
    if (note) note.textContent = n === 1 ? "1 unit: a whole outcome." : `${n} units make one outcome.`;
  });
}

/**
 * partner-window-view.ts
 *
 * What it does: the partner window (DECISIONS 69, 70): drawn from the current state outside the page that is redrawn, so nothing typed in the profile is lost when the page behind it refreshes. The scroll position is kept, so adding a row does not jump to the top.
 * Who calls it: app/draw/draw.ts, app/windows/partner-window-events.ts and app/events/button-events.ts.
 * Depends on: app/state.ts, app/session/view.ts and app/partners/.
 */

import { readPartnerForm } from "../partners/partner-form";
import { partnerWindowHtml, type PartnerTab } from "../partners/partner-window";
import { dropWindow, putWindow } from "../shared/windows";
import { state } from "../state";
import { view } from "../session/view";

function partnerCtx() {
  const v = view();
  return { types: state.partnerTypes, fields: state.partnerFields, items: v.flaggedItems.map((i) => ({ id: i.id, name: i.name })), others: state.projects.filter((p) => p.levels.length > 0).map((p) => ({ id: p.id, name: p.name })) };
}
// Draws the window from the current state. The scroll position is kept, so adding a row does not jump to the top.
export function renderPartnerWindow(error = "", ok = false): void {
  const w = state.partnerWin;
  if (!w.open) return;
  let root = document.getElementById("modal-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "modal-root";
    document.body.appendChild(root);
  }
  const scroll = (root.querySelector(".pf-body") as HTMLElement | null)?.scrollTop ?? 0;
  const existing = state.projects.find((p) => p.id === w.id);
  root.dataset.id = w.id;
  putWindow(root, partnerWindowHtml(view(), w.id, w.tab, partnerCtx(), (w.draft ?? existing ?? {}) as Parameters<typeof partnerWindowHtml>[4], error));
  const body = root.querySelector(".pf-body") as HTMLElement | null;
  if (body) body.scrollTop = scroll;
  if (ok) document.getElementById("pf-error")?.classList.add("ok");
  syncNewType();
}
export function openPartnerWindow(id: string, tab: PartnerTab = "profile"): void {
  state.partnerWin = { open: true, id, tab, draft: null };
  if (id) state.openProject = id;
  renderPartnerWindow();
}
export function closePartnerWindow(): void {
  state.partnerWin = { open: false, id: "", tab: "profile", draft: null };
  state.agrEdit = ""; state.agrBase = ""; state.agrDraft = undefined; state.agrError = ""; // an agreement form left open is not kept
  dropWindow(document.getElementById("modal-root"));
}
// Shows the box for a new type's name only while "New type..." is chosen.
export function syncNewType(): void {
  const sel = document.getElementById("pf-type") as HTMLSelectElement | null;
  const wrap = document.getElementById("pf-newtype-wrap");
  if (sel && wrap) wrap.hidden = sel.value !== "__new__";
}
export const readForm = () => readPartnerForm(document.getElementById("modal-root") as HTMLElement);

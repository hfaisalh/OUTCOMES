/**
 * timeline-load.ts
 *
 * What it does: asks the server for the logged changes of the thing a history is about (DECISIONS 353), once, when its history is first shown, and draws again when they arrive. In the demo there is no server, so nothing is asked and the history says so.
 * Who calls it: the gift window, the beneficiary window and the history window, just after they draw; the reply handling (app/outcomes/live-reply.ts) clears what was asked after any change. Depends on: the state, the keys the timeline module says to ask for, and the browser's fetch.
 * Data flow: the thing (kind and id) in; a request for its keys; the summaries kept in state.timelineUi; a redraw.
 *
 * Rules:
 * - Rule: each thing is asked for once, until something changes. A failed request is not asked again until then, and the history shows what the records hold.
 */

import { keysFor } from "../../modules/24-timeline/timeline";
import type { ChangeSummary } from "../../modules/24-timeline/types";
import type { ScopeKind } from "../../modules/24-timeline/scopes";
import { view } from "../session/view";
import { state } from "../state";
import { historyCount, timelineCard } from "./timeline-card";
import { timelineState } from "./timeline-state";
import { scopeId } from "./timeline-ui";

export function ensureHistory(kind: ScopeKind, id: string): void {
  const ui = state.timelineUi, at = scopeId(kind, id);
  if (!state.live() || id === "" || ui.asked[at]) return;
  ui.asked[at] = true;
  const keys = keysFor(kind, id, timelineState(view()));
  if (keys.length === 0) return;
  void fetch(`/api/outcomes?history=${encodeURIComponent(JSON.stringify(keys))}`, { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("no"))))
    .then((j: { changes?: ChangeSummary[] }) => { ui.changes[at] = j.changes ?? []; refreshCards(); })
    .catch(() => undefined);
}

// Something changed, so what was read is out of date: ask again the next time a history is shown.
export function forgetHistory(): void { state.timelineUi.asked = {}; state.timelineUi.changes = {}; }

// Draws every history on screen again, in place, so a form being filled in next to it is never wiped (the beneficiary window) and a window does not flicker.
export function refreshCards(): void {
  for (const el of document.querySelectorAll<HTMLElement>(".hist-card[data-tl-ensure]")) {
    const at = el.dataset["tlEnsure"] ?? "", cut = at.indexOf(":");
    if (cut > 0) {
      const kind = at.slice(0, cut) as ScopeKind, id = at.slice(cut + 1);
      el.outerHTML = timelineCard(view(), kind, id);
      // The number on the History tab follows what the history now holds (DECISIONS 354).
      for (const n of document.querySelectorAll<HTMLElement>("[data-wcount$=':history']")) n.textContent = `(${historyCount(view(), kind, id)})`;
    }
  }
}

// After a window is drawn, or a tab is shown: if it holds a history that has not been asked for, ask. The card says which thing it is about (data-tl-ensure="kind:id"), so each window needs only this one call.
// Rule (DECISIONS 354): a history on a tab that is not open is not asked for. It is asked once, when its tab is first shown.
export function ensureVisible(root: ParentNode | null): void {
  const card = root?.querySelector?.("[data-tl-ensure]") as HTMLElement | null | undefined;
  if (card?.closest("[role=tabpanel][hidden]")) return;
  const at = card?.dataset["tlEnsure"] ?? "";
  const cut = at.indexOf(":");
  if (cut > 0) ensureHistory(at.slice(0, cut) as ScopeKind, at.slice(cut + 1));
}

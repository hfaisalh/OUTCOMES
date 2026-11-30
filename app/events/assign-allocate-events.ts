/**
 * assign-allocate-events.ts
 *
 * What it does: the buttons and lists of the Assignment page (DECISIONS 170) and the Allocate page (DECISIONS 175): run, confirm, reset, unassign, pick a partner or a place for one gift, and the filters.
 * Who calls it: app/main.ts, once (installAssignEvents, installAllocateEvents).
 * Depends on: app/outcomes/outcome-change.ts and app/state.ts.
 */

import { state } from "../state";
import { outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";

export function installAssignEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-asg]") as HTMLElement | null;
    if (!b || b.tagName === "SELECT") return;
    const what = b.dataset.asg;
    if (what === "run") void outcomeChange({ action: "asg-run" });
    else if (what === "confirm") void outcomeChange({ action: "asg-confirm" });
    else if (what === "reset") void outcomeChange({ action: "asg-reset" });
    else if (what === "unassign") void outcomeChange({ action: "asg-unassign", key: b.dataset.key ?? "" });
  });
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.dataset?.asg === "set" && t.value !== "") void outcomeChange({ action: "asg-set", key: t.dataset.key ?? "", partnerId: t.value });
    else if (t?.dataset?.asgf === "filter") { state.assignFilter = t.value; draw(); }
  });
}

export function installAllocateEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-alc]") as HTMLElement | null;
    if (!b || b.tagName === "SELECT") return;
    const what = b.dataset.alc;
    if (what === "run") void outcomeChange({ action: "alc-run" });
    else if (what === "reset") void outcomeChange({ action: "alc-reset" });
    else if (what === "undo") void outcomeChange({ action: "alc-undo", key: b.dataset.key ?? "" });
  });
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.dataset?.alc === "set" && t.value !== "") void outcomeChange({ action: "alc-set", key: t.dataset.key ?? "", enrolmentId: t.value });
    if (t?.dataset?.alc === "site") void outcomeChange({ action: "alc-site", outcomeRef: t.dataset.outcome ?? "", atSite: t.value });
    else if (t?.dataset?.allocf === "filter") { state.allocFilter = t.value; draw(); }
  });
}

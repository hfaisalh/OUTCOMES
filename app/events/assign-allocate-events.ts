/**
 * assign-allocate-events.ts
 *
 * What it does: the buttons and lists of the Assignment page (DECISIONS 170) and the Allocate page (DECISIONS 175): run, confirm, reset, unassign, pick a partner or a place for one gift, and the filters.
 * Who calls it: app/main.ts, once (installAssignEvents, installAllocateEvents).
 * Depends on: app/outcomes/outcome-change.ts and app/state.ts.
 */

import { askSure } from "../shared/ask";
import { state } from "../state";
import { outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";
import { changeWithUndo } from "./undoable";

// Rule (DECISIONS 404): Undo is offered only for a gift that had no partner or place before. A move is put right by choosing again.
const assignOne = (key: string, partnerId: string): Promise<void> =>
  changeWithUndo({ body: { action: "asg-set", key, partnerId }, inverse: state.assignments.records.some((r) => r.key === key) ? null : { action: "asg-unassign", key }, said: "Assigned." });
const allocateOne = (key: string, enrolmentId: string): Promise<void> =>
  changeWithUndo({ body: { action: "alc-set", key, enrolmentId }, inverse: state.allocations.records.some((r) => r.key === key && r.to === undefined) ? null : { action: "alc-undo", key }, said: "Allocated." });

export function installAssignEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-asg]") as HTMLElement | null;
    if (!b || b.tagName === "SELECT") return;
    const what = b.dataset.asg;
    if (what === "run") void outcomeChange({ action: "asg-run" });
    else if (what === "confirm") void outcomeChange({ action: "asg-confirm" });
    else if (what === "reset") void askSure("Reset assignments? The assignments made here are taken back, and the gifts wait to be assigned again.", "Reset assignments").then((ok) => { if (ok) void outcomeChange({ action: "asg-reset" }); });
    else if (what === "unassign") void outcomeChange({ action: "asg-unassign", key: b.dataset.key ?? "" });
  });
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.dataset?.asg === "set" && t.value !== "") void assignOne(t.dataset.key ?? "", t.value);
    else if (t?.dataset?.asgf === "filter") { state.assignFilter = t.value; draw(); }
  });
}

export function installAllocateEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-alc]") as HTMLElement | null;
    if (!b || b.tagName === "SELECT") return;
    const what = b.dataset.alc;
    if (what === "run") void outcomeChange({ action: "alc-run" });
    else if (what === "reset") void askSure("Reset allocations? The allocations made here are taken back, and the gifts wait to be allocated again.", "Reset allocations").then((ok) => { if (ok) void outcomeChange({ action: "alc-reset" }); });
    else if (what === "undo") void outcomeChange({ action: "alc-undo", key: b.dataset.key ?? "" });
  });
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.dataset?.alc === "set" && t.value !== "") void allocateOne(t.dataset.key ?? "", t.value);
    if (t?.dataset?.alc === "site") void outcomeChange({ action: "alc-site", outcomeRef: t.dataset.outcome ?? "", atSite: t.value });
    else if (t?.dataset?.allocf === "filter") { state.allocFilter = t.value; draw(); }
  });
}

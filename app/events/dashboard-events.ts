/**
 * dashboard-events.ts
 *
 * What it does: the switches of the Dashboard's orders card (DECISIONS 409) and the Value or Gifts switch of the river (DECISIONS 411).
 * Who calls it: app/main.ts, once. Depends on: app/state.ts and the draw.
 * Rule: at least one switch stays on, so the card is never empty by accident.
 */

import { draw } from "../draw/draw";
import { state } from "../state";

export function installDashboardEvents(): void {
  document.addEventListener("click", (e) => {
    const by = ((e.target as HTMLElement).closest?.("[data-flow-by]") as HTMLElement | null)?.dataset.flowBy;
    if (by) { state.flowBy = by; draw(); return; }
    const chip = (e.target as HTMLElement).closest?.("[data-order-type]") as HTMLElement | null;
    const type = chip?.dataset.orderType;
    if (!type) return;
    const next = state.orderTypes.includes(type) ? state.orderTypes.filter((t) => t !== type) : [...state.orderTypes, type];
    if (next.length > 0) state.orderTypes = next;
    draw();
  });
}

/**
 * attention-events.ts
 *
 * What it does: the filter chips of Needs attention (DECISIONS 404).
 * Who calls it: app/main.ts, once. Depends on: app/state.ts and the draw.
 * Data flow: a chip click sets which part of the list is shown; the page is drawn again.
 */

import { draw } from "../draw/draw";
import { state } from "../state";

export function installAttentionEvents(): void {
  document.addEventListener("click", (e) => {
    const chip = (e.target as HTMLElement).closest?.("[data-attn-tab],[data-donor-tab]") as HTMLElement | null;
    if (!chip) return;
    if (chip.dataset.attnTab) state.attnTab = chip.dataset.attnTab;
    if (chip.dataset.donorTab) state.donorTab = chip.dataset.donorTab;
    draw();
  });
}

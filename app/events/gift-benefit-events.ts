/**
 * gift-benefit-events.ts
 *
 * What it does: the Save and take-back buttons of the "Benefit for this gift" box (DECISIONS 384).
 * Who calls it: app/main.ts, once. Depends on: the outcome change, the live reload and the draw.
 * Data flow: a click sends the choice; the work orders are read again and the page and the open window are drawn.
 */

import { outcomeChange } from "../outcomes/outcome-change";
import { reloadLive } from "../session/live";
import { draw } from "../draw/draw";
import { state } from "../state";

export function installGiftBenefitEvents(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-gb]") as HTMLElement | null;
    if (!b) return;
    const value = (id: string): string => (document.getElementById(id) as HTMLSelectElement | null)?.value ?? "";
    const clear = b.dataset.gb === "clear";
    void outcomeChange({ action: "gift-benefit", key: b.dataset.key ?? "", ...(clear ? { clear: true } : { itemId: value("gb-item"), units: Number(value("gb-units")) }) })
      .then(() => { const said = state.message; return state.live() ? reloadLive().then(() => { state.message = said; }) : undefined; })
      .then(draw);
  });
}

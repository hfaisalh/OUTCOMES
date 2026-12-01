/**
 * donor-events.ts
 *
 * What it does: the clicks and file choice for finding and answering the same donor (DECISIONS 403).
 * Who calls it: app/main.ts, once. Depends on: app/session/donor-finder.ts, the Salesforce files already read, the outcome change and the live reload.
 * Data flow: a click sends the listed donor numbers and the answer; the saved data is read again and the page redrawn.
 */

import { draw } from "../draw/draw";
import { outcomeChange } from "../outcomes/outcome-change";
import { findDonors, sendDonorMatches } from "../session/donor-finder";
import { reloadLive } from "../session/live";
import { sfGifts } from "../session/salesforce";
import { state } from "../state";

async function answer(pairs: string[][], how: string): Promise<void> {
  await outcomeChange({ action: "donor-answer", answer: how, pairs });
  const said = state.message;
  if (state.live()) await reloadLive();
  state.message = said;
  draw();
}

export function installDonorEvents(): void {
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === "crm-order-files") void findDonors([...(t.files ?? [])], sfGifts());
  });
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target.closest?.("[data-donor-send]")) return void sendDonorMatches();
    const one = target.closest?.("[data-donor-answer]") as HTMLElement | null;
    if (one) return void answer([[one.dataset.no ?? "", one.dataset.crm ?? ""]], one.dataset.donorAnswer ?? "");
    const all = target.closest?.("[data-donor-all]") as HTMLElement | null;
    if (!all) return;
    // The pairs are the ones on the button, so nothing that appears later is answered.
    const pairs = JSON.parse(all.dataset.donorAll ?? "[]") as string[][];
    if (window.confirm(`Join these ${pairs.length} donors? Their Salesforce gifts move to the CRM donor. You can undo each one.`)) void answer(pairs, "same");
  });
}

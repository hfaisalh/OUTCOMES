/**
 * donor-events.ts
 *
 * What it does: the clicks and file choice for finding and answering the same donor (DECISIONS 403).
 * Who calls it: app/main.ts, once. Depends on: app/session/donor-finder.ts, the Salesforce files already read, undoable.ts and the live reload.
 * Data flow: a click sends the listed donor numbers and the answer; the saved data is read again and Undo is offered.
 */

import { findDonors, sendDonorMatches } from "../session/donor-finder";
import { reloadLive } from "../session/live";
import { sfGifts } from "../session/salesforce";
import { state } from "../state";
import { changeWithUndo } from "./undoable";
import { askSure } from "../shared/ask";

const answer = (pairs: string[][], how: string): Promise<void> =>
  changeWithUndo({
    body: { action: "donor-answer", answer: how, pairs },
    inverse: how === "undo" ? null : { action: "donor-answer", answer: "undo", pairs },
    after: async () => { if (state.live()) await reloadLive(); },
  });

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
    void askSure(`Join these ${pairs.length} donors? Their Salesforce gifts move to the CRM donor. You can undo each one.`, `Join ${pairs.length} donors`, false).then((yes) => { if (yes) void answer(pairs, "same"); });
  });
}

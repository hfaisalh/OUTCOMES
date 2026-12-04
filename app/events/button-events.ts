/**
 * button-events.ts
 *
 * What it does: the buttons that save a decision: the Agreements tab of the partner window (DECISIONS 343), the release approvals (DECISIONS 339) and the sample setup buttons (DECISIONS 168).
 * Who calls it: app/main.ts, once (installAgreementEvents, installReleaseEvents, installSampleEvents).
 * Depends on: app/outcomes/outcome-change.ts, app/windows/partner-window-view.ts and app/partners/agreements-tab.ts.
 */

import { readAgreementForm, refreshDiff } from "../partners/agreements-tab";
import { state } from "../state";
import { reloadLive } from "../session/live";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";
import { renderPartnerWindow } from "../windows/partner-window-view";
import { askSure } from "../shared/ask";

export function installAgreementEvents(): void {
  // Agreements (DECISIONS 343): the buttons of the partner window's Agreements tab. What was typed is kept when the server refuses it.
  // While a rate is typed, only the "what is different" box is redrawn.
  document.addEventListener("input", (e) => { if ((e.target as HTMLElement | null)?.closest?.(".ag-form")) refreshDiff(document); });
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-agr]") as HTMLElement | null;
    if (!b) return;
    const what = b.dataset.agr;
    const id = b.dataset.id ?? "";
    const again = (): void => renderPartnerWindow();
    if (what === "new") { state.agrEdit = "new"; state.agrBase = ""; state.agrDraft = undefined; state.agrError = ""; return again(); }
    if (what === "revise") { state.agrEdit = "new"; state.agrBase = id; state.agrDraft = undefined; state.agrError = ""; return again(); }
    if (what === "edit") { state.agrEdit = id; state.agrDraft = undefined; state.agrError = ""; return again(); }
    if (what === "cancel") { state.agrEdit = ""; state.agrDraft = undefined; state.agrError = ""; return again(); }
    if (what === "save") {
      const form = readAgreementForm(document);
      state.agrDraft = form;
      const editing = state.agrEdit === "new" || id === "new";
      void outcomeChange(editing ? { action: "agr-create", partnerId: b.dataset.partner ?? state.partnerWin.id, ...form } : { action: "agr-edit", id, ...form }).then(() => {
        if (lastError()) { state.agrError = lastError(); return again(); }
        state.agrEdit = ""; state.agrDraft = undefined; state.agrError = ""; again();
      });
      return;
    }
    const action = what === "send" ? "agr-send" : what === "withdraw" ? "agr-withdraw" : what === "remove" ? "agr-remove" : "";
    if (action) void outcomeChange({ action, id }).then(again);
  });
}

export function installReleaseEvents(): void {
  // Release approvals (DECISIONS 339): release the place, or keep waiting the number of days typed beside the button.
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-rel]") as HTMLElement | null;
    if (!b) return;
    const key = b.dataset.key ?? "";
    if (b.dataset.rel === "approve") void outcomeChange({ action: "rel-approve", key });
    else if (b.dataset.rel === "wait") { const days = Number((document.querySelector(`[data-rel-days="${CSS.escape(key)}"]`) as HTMLInputElement | null)?.value); void outcomeChange({ action: "rel-wait", key, days }); }
  });
}

export function installSampleEvents(): void {
  // The sample setup buttons on the Organisation settings page (DECISIONS 168).
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-sample]") as HTMLElement | null;
    if (!b) return;
    const which = b.dataset.sample ?? "";
    const action = which === "remove" ? "sample-remove" : which === "scenario" ? "sample-scenario-load" : which === "scenario-remove" ? "sample-scenario-remove" : "sample-load";
    // Rule (DECISIONS 416): in a sandbox, removing the sample deletes the sample gifts too, so it is confirmed first. Real records are never touched. The demo deletes no gift, so it does not ask.
    // The scenario changes the saved workflows too, and loading the setup can add gifts and workflows (DECISIONS 374), so a live organisation reads everything again afterwards.
    // Rule: reading again clears the message, so it is put back: the person should still see what happened.
    const go = (): void => void outcomeChange({ action }).then(() => { const said = state.message; return (which.startsWith("scenario") || which === "load" || which === "remove") && state.live() ? reloadLive().then(() => { state.message = said; draw(); }) : undefined; });
    if (which === "remove" && state.live()) return void askSure("Remove all the sample data: the sample partners, children, funders and proposals, and the sample gifts with everything done to them? Your own records stay. Load sample setup brings a fresh set.", "Remove the sample data").then((yes) => { if (yes) go(); });
    go();
  });
}

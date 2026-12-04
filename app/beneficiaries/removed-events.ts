/**
 * removed-events.ts
 *
 * What it does: the buttons of the "Removed records" card (DECISIONS 508): asking for the reason, opening a kept record (the server writes who and why on it and gives the record for this one look), putting a record back, and closing it.
 * Who calls it: loaded by app/main.ts; it registers its own handlers on the page. Depends on: the card's state (removed-card.ts), the server call, the shared question and the shell's redraw.
 * Data flow: Open -> { action: "ben-remove-open", id, reason } -> the reply carries the record once (keptOpened) and it is held only in this card's state, never in the saved page data. In the demo everything is on the page, so the same rule runs here.
 */

import { openKept } from "../../modules/07-beneficiaries/kept";
import { applyLiveReply } from "../outcomes/live-reply";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { changeOutcomes } from "../shared/api";
import { askSure } from "../shared/ask";
import { shell } from "../shell";
import { state } from "../state";
import { removedUi } from "./removed-card";

// --- Opening one record ---
async function open(id: string, reason: string): Promise<void> {
  removedUi.error = "";
  try {
    if (state.live()) {
      const body = { action: "ben-remove-open", id, reason };
      const r = await changeOutcomes(body);
      applyLiveReply(r, body);
      removedUi.opened = (r as { keptOpened?: typeof removedUi.opened }).keptOpened ?? null;
    } else {
      const o = openKept(state.beneficiaries, id, "You (demo)", reason, new Date().toISOString());
      if ("error" in o) throw new Error(o.error);
      state.beneficiaries = o.value;
      removedUi.opened = o.kept;
    }
    removedUi.asking = "";
  } catch (e) {
    removedUi.error = e instanceof Error ? e.message : "The record could not be opened.";
  }
  shell.draw();
}

// --- The events ---
document.addEventListener("submit", (e) => {
  const form = (e.target as HTMLElement).closest?.('form[data-rmv-form="open"]') as HTMLFormElement | null;
  if (!form) return;
  e.preventDefault();
  void open(form.dataset.id ?? "", String(new FormData(form).get("reason") ?? "").trim());
});
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-rmv]") as HTMLElement | null;
  if (!b) return;
  const what = b.dataset.rmv, id = b.dataset.id ?? "";
  removedUi.error = "";
  if (what === "ask") { removedUi.asking = id; shell.draw(); (document.querySelector(".rmv-ask input") as HTMLElement | null)?.focus(); return; }
  if (what === "cancel") { removedUi.asking = ""; return shell.draw(); }
  if (what === "close") { removedUi.opened = null; return shell.draw(); }
  if (what === "back") {
    void askSure(`Put ${removedUi.opened?.record.name ?? id} (${id}) back in the register? They return inactive, so nothing starts again by itself.`, "Put back", false).then(async (yes) => {
      if (!yes) return;
      await outcomeChange({ action: "ben-remove-undo", id });
      if (lastError() !== "") removedUi.error = lastError(); else removedUi.opened = null;
      shell.draw();
    });
  }
});

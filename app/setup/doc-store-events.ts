/**
 * doc-store-events.ts
 *
 * What it does: the two buttons of the Document store card (DECISIONS 520): Save the settings, and Test the connection.
 * Who calls it: loaded by app/main.ts, which registers the listener once. Depends on: the card's state (doc-store-card.ts), the server call and the shell's redraw.
 * Data flow: a press -> { action: "store-save", kind, driveId, folderId, secretName, enabled } or { action: "store-test" } -> the result is shown on the card.
 *
 * Rule: a refusal is shown on the card, in words, and what was typed stays in the boxes.
 */

import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { shell } from "../shell";
import { state } from "../state";
import { storeUi } from "./doc-store-card";

const value = (id: string): string => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? "";
const page = (globalThis as { document?: Document }).document;

page?.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest?.("[data-ds]") as HTMLElement | null;
  if (!b) return;
  const typed = { kind: value("ds-kind"), driveId: value("ds-drive"), folderId: value("ds-folder"), secretName: value("ds-secret"), enabled: (document.getElementById("ds-enabled") as HTMLInputElement | null)?.checked === true };
  const after = (): void => {
    const e2 = lastError();
    if (e2 !== "") { // a refusal: say it on the card and put back what was typed
      storeUi.note = { ok: false, message: e2 }; state.message = ""; shell.draw();
      for (const [id, v] of [["ds-drive", typed.driveId], ["ds-folder", typed.folderId], ["ds-secret", typed.secretName]] as const) { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.value = v; }
    } else { state.message = ""; shell.draw(); }
  };
  storeUi.note = null;
  // Rule: Save answers at once (the button reads Saving), and a save that worked says so with the time, so a second press is seen to have worked too.
  if (b.dataset["ds"] === "save") { storeUi.saving = true; shell.draw(); void outcomeChange({ action: "store-save", ...typed }).then(() => { storeUi.saving = false; if (lastError() === "" && storeUi.note?.ok) storeUi.note = { ok: true, message: `${storeUi.note.message} (${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })})` }; after(); }); }
  // Rule: a test is of what is on the card, so it is saved first; a refused save is shown and nothing is tested.
  else void outcomeChange({ action: "store-save", ...typed }).then(async () => { if (lastError() !== "") return after(); storeUi.note = null; storeUi.busy = true; shell.draw(); await outcomeChange({ action: "store-test" }); storeUi.busy = false; after(); });
});

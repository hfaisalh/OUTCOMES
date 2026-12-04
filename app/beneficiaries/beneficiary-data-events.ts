/**
 * beneficiary-data-events.ts
 *
 * What it does: the two buttons of "Download or erase their data" in the beneficiary window: downloading everything held about one beneficiary as a file, and erasing them for good.
 * Who calls it: loaded by app/main.ts; it registers its own click handler on the page. Depends on: the shared state, the erasure rules (modules/07-beneficiaries/erasure.ts), the confirm question (app/shared/ask.ts) and the beneficiary window.
 * Data flow: Download builds the file in the browser from what is on screen, nothing is sent. Erase checks the legal reason and the ID were typed, asks "are you sure" with what will be lost, then sends ben-erase; a refusal is shown beside the button.
 * UX: erasing takes two deliberate steps (type the ID, then confirm the warning), and every refusal is said next to the button that caused it, never out of sight.
 */

import { exportBeneficiary } from "../../modules/07-beneficiaries/erasure";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { askSure } from "../shared/ask";
import { state } from "../state";
import { renderBenWindow } from "./beneficiary-window";

// --- Saying something beside the buttons ---
function say(text: string): void {
  const box = document.getElementById("rg-erase-note");
  if (box) box.textContent = text;
}

// --- Download ---
function download(id: string): void {
  const data = exportBeneficiary(state.beneficiaries, state.enrolments, state.allocations, id);
  if (!data) return say("There is nothing to download for this record.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  link.download = `${id}-data.json`;
  // The link must be in the page for every browser to start the download; the address is freed a moment later, once the download has begun.
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  say(`Downloaded ${id}-data.json.`);
}

// --- Erase ---
async function erase(id: string): Promise<void> {
  const typed = ((document.getElementById("rg-erase-confirm") as HTMLInputElement | null)?.value ?? "").trim();
  // Rule: the ID must be typed first, so a slip of the hand never erases anyone.
  if (typed !== id) { say(`Type ${id} in the box first, exactly as shown, then press Erase for good.`); document.getElementById("rg-erase-confirm")?.focus(); return; }
  // Rule (DECISIONS 508): records are kept. Erasing for good is only for when the law requires it, so the legal reason is asked for and written down.
  const reason = ((document.getElementById("rg-erase-reason") as HTMLInputElement | null)?.value ?? "").trim();
  if (reason.length < 5) { say("Give the legal reason for erasing first. If there is none, remove the record from the lists instead: it is then kept."); document.getElementById("rg-erase-reason")?.focus(); return; }
  const name = state.beneficiaries.records.find((r) => r.id === id)?.name ?? id;
  const yes = await askSure(`Erase ${name} (${id}) for good? Their record, their enrolments, the funding allocated to them and what the change log says about them are deleted. Gifts that supported them go back to wait for allocation. This cannot be undone, and nothing is kept. Do this only when the law requires it. Download their data first if a copy is needed.`, "Erase for good");
  if (!yes) return;
  await outcomeChange({ action: "ben-erase", id, confirm: typed, reason });
  if (lastError() !== "") return say(lastError());
  state.benWin = { ...state.benWin, open: false };
  renderBenWindow();
  state.message = `${id} was erased.`;
}

// --- The events ---
document.addEventListener("click", (e) => {
  const el = (e.target as HTMLElement).closest?.('[data-bn="export"],[data-bn="erase"]') as HTMLElement | null;
  if (!el || !state.benWin.open || state.benWin.id === "") return;
  say("");
  if (el.dataset.bn === "export") return download(state.benWin.id);
  void erase(state.benWin.id);
});

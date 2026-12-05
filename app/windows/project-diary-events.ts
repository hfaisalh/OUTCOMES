/**
 * project-diary-events.ts
 *
 * What it does: the buttons of the Diary tab of the project window (DECISIONS 530): add an update, end a wait, remove an update.
 * Who calls it: app/main.ts (installDiaryEvents, once). Depends on: app/outcomes/outcome-change.ts for the request, app/windows/project-window.ts to redraw, and the ask window for a removal.
 * Data flow: a press -> { action: "dry-add" | "dry-done" | "dry-remove", ... } -> the diary comes back in the reply and the tab is drawn again.
 *
 * Rules:
 * - Rule: a refusal is shown beside the Add button, and what was typed stays in the boxes.
 * - Rule: removing an update asks first.
 */

import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { removeThen } from "../shared/ask";
import { state } from "../state";
import { renderProjectWindow } from "./project-window";

const box = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

export function installDiaryEvents(): void {
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-dry]") as HTMLElement | null;
    if (!el || !state.projectWin.open) return;
    const what = el.dataset["dry"], id = el.dataset["id"] ?? "";
    if (what === "add") {
      const typed = { date: box("dy-date")?.value ?? "", text: box("dy-text")?.value ?? "", link: box("dy-link")?.value.trim() ?? "", waitingFor: box("dy-wait")?.value.trim() ?? "" };
      return void outcomeChange({ action: "dry-add", projectId: state.projectWin.id, ...typed }, true).then(() => {
        const err = lastError();
        renderProjectWindow(err);
        if (err === "") return;
        for (const [k, v] of [["dy-date", typed.date], ["dy-text", typed.text], ["dy-link", typed.link], ["dy-wait", typed.waitingFor]] as const) { const b = box(k); if (b) b.value = v; }
      });
    }
    if (what === "done") return void outcomeChange({ action: "dry-done", id }, true).then(() => { renderProjectWindow(lastError()); });
    if (what === "remove") removeThen("this update", () => void outcomeChange({ action: "dry-remove", id }, true).then(() => { renderProjectWindow(lastError()); }));
  });
}

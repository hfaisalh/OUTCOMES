/**
 * project-distribution-events.ts
 *
 * What it does: the buttons of the Distributions tab of the project window (DECISIONS 532): record an event, remove one.
 * Who calls it: app/main.ts (installDistributionEvents, once). Depends on: app/outcomes/outcome-change.ts for the request, app/windows/project-window.ts to redraw, and the ask window for a removal.
 * Data flow: a press -> { action: "dst-add" | "dst-remove", ... } -> the events come back in the reply and the tab is drawn again.
 *
 * Rules:
 * - Rule: a refusal is shown beside the Record button, and what was typed stays in the boxes.
 * - Rule: removing an event asks first.
 */

import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { removeThen } from "../shared/ask";
import { state } from "../state";
import { renderProjectWindow } from "./project-window";

const SINGLE = ["dst-date", "dst-place", "dst-lead", "dst-reached", "dst-kind", "dst-link", "dst-note"] as const;
const box = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;
const all = (sel: string): HTMLInputElement[] => [...document.querySelectorAll<HTMLInputElement>(sel)];

export function installDistributionEvents(): void {
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest?.("[data-dst]") as HTMLElement | null;
    if (!el || !state.projectWin.open) return;
    const what = el.dataset["dst"], id = el.dataset["id"] ?? "";
    if (what === "add") {
      // What was typed, kept so a refusal does not lose it.
      const typed = Object.fromEntries(SINGLE.map((k) => [k, box(k)?.value ?? ""])), whats = all("[data-dst-what]").map((i) => i.value), nums = all("[data-dst-num]").map((i) => i.value);
      const body = { action: "dst-add", projectId: state.projectWin.id, date: typed["dst-date"], place: typed["dst-place"], lead: typed["dst-lead"], reached: typed["dst-reached"], reachedKind: typed["dst-kind"], link: (typed["dst-link"] ?? "").trim(), note: typed["dst-note"], counts: whats.map((w, i) => ({ what: w, number: nums[i] ?? "" })) };
      return void outcomeChange(body, true).then(() => {
        const err = lastError();
        renderProjectWindow(err);
        if (err === "") return;
        for (const k of SINGLE) { const b = box(k); if (b) b.value = typed[k] ?? ""; }
        all("[data-dst-what]").forEach((i, n) => { i.value = whats[n] ?? ""; });
        all("[data-dst-num]").forEach((i, n) => { i.value = nums[n] ?? ""; });
      });
    }
    if (what === "remove") removeThen("this distribution", () => void outcomeChange({ action: "dst-remove", id }, true).then(() => { renderProjectWindow(lastError()); }));
  });
}

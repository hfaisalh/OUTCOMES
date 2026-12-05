/**
 * project-report-events.ts
 *
 * What it does: the controls of the Reports tab of the project window (DECISIONS 532): choose the report and the month, copy it as text, print it, and save the actual cost of a completion report.
 * Who calls it: app/main.ts (installReportEvents, once). Depends on: app/projects/report-input.ts and reports-tab.ts for the report, app/outcomes/outcome-change.ts for the one request, and app/windows/project-window.ts to redraw.
 * Data flow: a press -> the tab drawn again with the report chosen; Save actual cost -> { action: "pcr-save", ... } -> the figure comes back in the reply.
 *
 * Rules:
 * - Rule: printing shows only the report, so what is printed or saved as a PDF is the report and nothing else.
 * - Rule: copying is refused quietly by some browsers; the report is then selected so it can be copied by hand.
 */

import { reportText } from "../../modules/41-project-reports/report";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { reportInputOf } from "../projects/report-input";
import { reportOf } from "../projects/reports-tab";
import { state } from "../state";
import { renderProjectWindow } from "./project-window";

// The report chosen, kept while the page is open.
export const reportUi = { kind: "period" as "period" | "completion", month: "", note: "" };
const box = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

export function installReportEvents(): void {
  document.addEventListener("change", (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id !== "rp-month" || !state.projectWin.open) return;
    reportUi.month = el.value; reportUi.note = "";
    renderProjectWindow();
  });
  document.addEventListener("click", (e) => {
    // Rule (DECISIONS 534): a press on a line of the evidence checklist moves it on, and the report below follows.
    const chip = (e.target as HTMLElement).closest?.("[data-evd]") as HTMLElement | null;
    if (chip && chip.dataset?.["evd"] && state.projectWin.open) return void outcomeChange({ action: "evd-set", projectId: state.projectWin.id, kind: chip.dataset["evd"], state: chip.dataset["next"] }, true).then(() => { renderProjectWindow(lastError()); });
    const el = (e.target as HTMLElement).closest?.("[data-rp]") as HTMLElement | null;
    if (!el || !el.dataset?.["rp"] || !state.projectWin.open) return;
    const what = el.dataset["rp"], id = state.projectWin.id;
    reportUi.note = "";
    if (what === "kind") { reportUi.kind = el.dataset["kind"] === "completion" ? "completion" : "period"; return renderProjectWindow(); }
    if (what === "copy") {
      const text = reportText(reportOf({ input: reportInputOf(id), kind: reportUi.kind, month: reportUi.month, ...(state.completions[id] ? { completion: state.completions[id] } : {}) }));
      const said = (words: string): void => { const s = document.getElementById("rp-note-said"); if (s) s.textContent = words; };
      return void (navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("no clipboard"))).then(() => said("Copied.")).catch(() => { const doc = document.getElementById("rp-doc"); if (doc) getSelection()?.selectAllChildren(doc); said("Selected: press copy on your keyboard."); });
    }
    if (what === "print") { document.documentElement.classList.add("rp-printing"); const done = (): void => { document.documentElement.classList.remove("rp-printing"); window.removeEventListener("afterprint", done); }; window.addEventListener("afterprint", done); window.print(); return; }
    if (what === "cost") {
      const typed = { actual: box("rp-actual")?.value ?? "", currency: box("rp-currency")?.value ?? "", note: box("rp-note")?.value ?? "" };
      void outcomeChange({ action: "pcr-save", projectId: id, ...typed }, true).then(() => {
        const err = lastError();
        reportUi.note = err === "" ? "Actual cost saved." : "";
        renderProjectWindow(err);
        if (err === "") return;
        for (const [k, v] of [["rp-actual", typed.actual], ["rp-currency", typed.currency], ["rp-note", typed.note]] as const) { const b = box(k); if (b) b.value = v; }
      });
    }
  });
}

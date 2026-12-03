/**
 * salesforce-events.ts
 *
 * What it does: the choosing, ticking, dragging and buttons of the Salesforce files card (DECISIONS 386).
 * Who calls it: app/main.ts, once. Depends on: app/session/salesforce.ts, the outcome change, the live reload and the draw.
 * Data flow: a change updates the choices and the preview is worked out again; Load and Remove change the saved data.
 */

import { draw } from "../draw/draw";
import { outcomeChange } from "../outcomes/outcome-change";
import { reloadLive } from "../session/live";
import { choose, loadSalesforce, readSalesforce, recompute, sfUi, skipTheRest } from "../session/salesforce";
import { state } from "../state";

// Redraws without moving the person: the same lists stay open, the donor list stays where it was scrolled to and the ticked box keeps the keyboard.
export function again(): void {
  const open = [...document.querySelectorAll<HTMLDetailsElement>("details[data-sf-keep]")].filter((d) => d.open).map((d) => d.dataset.sfKeep);
  const top = document.querySelector(".sf-donors")?.scrollTop ?? 0;
  const donor = (document.activeElement as HTMLElement | null)?.dataset?.sfDonor;
  recompute();
  draw();
  for (const k of open) document.querySelector(`details[data-sf-keep="${k}"]`)?.setAttribute("open", "");
  // The list is a new element after the redraw, so its place is put back once it is open again.
  const list = document.querySelector(".sf-donors");
  if (list) list.scrollTop = top;
  if (donor !== undefined) document.querySelector<HTMLElement>(`[data-sf-donor="${donor}"]`)?.focus({ preventScroll: true });
}

export function installSalesforceEvents(): void {
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.id === "sf-files") return void readSalesforce([...(t.files ?? [])]);
    if (t.id === "sf-from") sfUi.from = t.value;
    else if (t.dataset?.sfWebsite !== undefined) sfUi.includeWebsite = t.checked;
    else if (t.dataset?.sfLookalikes !== undefined) sfUi.includeLookalikes = t.checked;
    else if (t.dataset?.sfUnsure !== undefined) sfUi.includeUnsure = t.checked;
    else if (t.dataset?.sfBenefit !== undefined) choose(t.dataset.sfBenefit, t.value);
    else if (t.dataset?.sfDonor !== undefined) sfUi.sameDonors = t.checked ? [...sfUi.sameDonors, t.dataset.sfDonor] : sfUi.sameDonors.filter((x) => x !== t.dataset.sfDonor);
    else return;
    again();
  });
  // Drag a CRM item onto a benefit row: the same as choosing it from the row's list.
  document.addEventListener("dragstart", (e) => {
    const chip = (e.target as HTMLElement).closest?.("[data-sf-item]") as HTMLElement | null;
    if (chip) e.dataTransfer?.setData("text/x-sf-item", chip.dataset.sfItem ?? "");
  });
  document.addEventListener("dragover", (e) => {
    if ((e.target as HTMLElement).closest?.("[data-sf-drop]") && e.dataTransfer?.types.includes("text/x-sf-item")) e.preventDefault();
  });
  document.addEventListener("drop", (e) => {
    const row = (e.target as HTMLElement).closest?.("[data-sf-drop]") as HTMLElement | null;
    const item = e.dataTransfer?.getData("text/x-sf-item") ?? "";
    if (!row || item === "") return;
    e.preventDefault();
    choose(row.dataset.sfDrop ?? "", item);
    again();
  });
  // The lines not loaded: a tab is chosen by a click, or by the arrow keys while a tab has the focus (DECISIONS 465).
  const showTab = (k: string): void => { sfUi.tab = k; again(); document.querySelector<HTMLElement>(`[data-sf-tab="${k}"]`)?.focus({ preventScroll: true }); };
  document.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest?.("[data-sf-tab]") as HTMLElement | null;
    if (t) showTab(t.dataset.sfTab ?? "");
  });
  document.addEventListener("keydown", (e) => {
    const t = (e.target as HTMLElement).closest?.("[data-sf-tab]") as HTMLElement | null;
    if (!t || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
    const all = [...document.querySelectorAll<HTMLElement>("[data-sf-tab]")];
    const next = all[(all.indexOf(t) + (e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length];
    if (next) { e.preventDefault(); showTab(next.dataset.sfTab ?? ""); }
  });
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-sf]") as HTMLElement | null;
    if (!b) return;
    if (b.dataset.sf === "skip-rest") { skipTheRest(); again(); return; }
    const act = b.dataset.sf;
    // Rule (DECISIONS 466): Load and Remove ask in the card first; only the Yes button does it.
    if (act === "load" || act === "remove") { sfUi.confirm = act; again(); document.querySelector<HTMLElement>(".sf-sure button")?.focus(); return; }
    if (act === "cancel") { sfUi.confirm = ""; again(); return; }
    if (act === "load-yes") { sfUi.confirm = ""; void loadSalesforce(); return; }
    if (act !== "remove-yes") return;
    sfUi.confirm = "";
    void outcomeChange({ action: "sf-remove" })
      .then(() => { const said = state.message; return state.live() ? reloadLive().then(() => { state.message = said; }) : undefined; })
      .then(() => { sfUi.note = state.message; again(); });
  });
}

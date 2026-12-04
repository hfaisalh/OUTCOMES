/**
 * partner-window-events.ts
 *
 * What it does: the events of the partner window and of the forms that offer places and parents: open and close, tabs, benefits line by line, contacts and documents, extra fields, save and remove, the register export and erasure, and the lists that hide options that do not fit.
 * Who calls it: app/main.ts, once (installPartnerWindowEvents).
 * Depends on: app/windows/partner-window-view.ts, app/outcomes/outcome-change.ts and app/state.ts.
 */

import { NO_BEN_FILTER } from "../beneficiaries/beneficiaries-page";
import { samplePartnerProfile } from "../../modules/06-projects/projects";
import { exportBeneficiary } from "../../modules/07-beneficiaries/erasure";
import { benefitRow, NEW_CONTACT_ROW, NEW_DOC_ROW } from "../partners/partner-form";
import { type PartnerTab } from "../partners/partner-window";
import { type PageId } from "../menu";
import { renderBenWindow } from "../beneficiaries/beneficiary-window";
import { state } from "../state";
import { view } from "../session/view";
import { lastError, outcomeChange } from "../outcomes/outcome-change";
import { draw } from "../draw/draw";
import { renderPartnerWindow, openPartnerWindow, closePartnerWindow, syncNewType, readForm } from "./partner-window-view";
import { dropSuperPlan, runSuperPlan } from "../super/after-save";
import { showSaveAnswer } from "../shared/save-as-new";
import { askSure } from "../shared/ask";

// --- Lists that hide the options that do not fit ---
// Hides the options of a list that do not fit, and says so when none do.
export function narrow(select: HTMLSelectElement | null, fits: (o: HTMLOptionElement) => boolean, emptyText: string, normalText: string): void {
  if (!select) return;
  let shown = 0;
  for (const o of [...select.options]) {
    if (o.value === "") continue;
    const ok = fits(o);
    o.hidden = !ok;
    o.disabled = !ok;
    if (ok) shown++;
  }
  if (select.selectedOptions[0]?.disabled) select.value = "";
  (select.options[0] as HTMLOptionElement).textContent = shown === 0 ? emptyText : normalText;
}
// Adding beneficiaries (DECISIONS 71): the type decides which places are offered and which groups (class, house) are asked for, and the place decides which groups are offered.
function filterPlaces(): void {
  const type = document.getElementById("pj-ben-type") as HTMLSelectElement | null;
  const place = document.getElementById("pj-ben-node") as HTMLSelectElement | null;
  if (!type || !place) return;
  const picked = type.selectedOptions[0] as HTMLOptionElement | undefined;
  const fwSel = document.getElementById("pj-ben-fw") as HTMLSelectElement | null;
  if (fwSel) fwSel.disabled = type.value !== ""; // a kind that is set up already says how it is sponsored
  const level = picked?.dataset.level ?? "";
  const groups = (picked?.dataset.groups ?? "").split(" ").filter((x) => x !== "");
  narrow(place, (o) => level === "" || o.dataset.level === level, "No location of this kind yet. Add one on the Structure tab.", "Place...");
  for (const g of document.querySelectorAll(".pj-ben-group") as NodeListOf<HTMLSelectElement>) {
    const used = groups.includes(g.dataset.groupLevel ?? "");
    g.hidden = !used;
    if (!used) g.value = "";
    narrow(g, (o) => place.value !== "" && (o.dataset.in ?? "").split(" ").includes(place.value), place.value === "" ? "Choose the location first" : "None in this location yet", g.getAttribute("aria-label") + "...");
  }
}
// Adding a place or a group: only the places of the level above are offered to sit inside (DECISIONS 71).
function filterParents(): void {
  const level = document.getElementById("pj-node-level") as HTMLSelectElement | null;
  const parent = document.getElementById("pj-node-parent") as HTMLSelectElement | null;
  if (!level || !parent) return;
  const above = (level.selectedOptions[0] as HTMLOptionElement | undefined)?.dataset.parentLevel;
  parent.disabled = level.value !== "" && above === "";
  narrow(parent, (o) => above !== undefined && o.dataset.level === above, level.value === "" ? "Inside..." : above === "" ? "Not inside anything" : "No location of that kind yet", "Inside...");
  if (above === "") (parent.options[0] as HTMLOptionElement).textContent = "Not inside anything";
}

// --- The events ---
export function installPartnerWindowEvents(): void {
  document.addEventListener("change", (e) => {
    const id = (e.target as HTMLElement).id;
    if (id === "pf-type") syncNewType();
    if (id === "pj-ben-type" || id === "pj-ben-node") filterPlaces();
    if (id === "pj-node-level") filterParents();
  });
  document.addEventListener("click", (e) => {
    const nav = (e.target as HTMLElement).closest("[data-nav]") as HTMLElement | null;
    if (!nav) return;
    // A link from one register to another, for example from a partner to its beneficiaries.
    state.page = nav.dataset.nav as PageId;
    if (nav.dataset.partner) state.benFilter = { ...NO_BEN_FILTER, partner: nav.dataset.partner };
    closePartnerWindow();
    draw();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.partnerWin.open) closePartnerWindow();
    const row = (e.target as HTMLElement).closest?.(".rowlink") as HTMLElement | null;
    if (row && e.key === "Enter") openPartnerWindow(row.dataset.id ?? "");
  });
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const tabBtn = target.closest("[data-pf-tab]") as HTMLElement | null;
    if (tabBtn && !(tabBtn as HTMLButtonElement).disabled) {
      if (state.partnerWin.tab === "profile") state.partnerWin.draft = readForm(); // what was typed is kept while another tab is open
      state.partnerWin.tab = tabBtn.dataset.pfTab as PartnerTab;
      return renderPartnerWindow();
    }
    const el = target.closest("[data-pf]") as HTMLElement | null;
    if (!el) return;
    const what = el.dataset.pf;
    if (what === "rm-item") {
      const row = el.closest(".pf-benrow") as HTMLElement | null;
      const sel = document.getElementById("pf-additem") as HTMLSelectElement | null;
      if (row && sel) {
        const name = row.querySelector("td")?.textContent ?? "";
        const o = document.createElement("option");
        o.value = row.dataset.item ?? ""; o.textContent = name;
        sel.appendChild(o);
        row.remove();
        if (!document.querySelector(".pf-benrow")) document.getElementById("pf-benempty")?.removeAttribute("hidden");
      }
      return;
    }
    if (what === "new") return openPartnerWindow("");
    if (what === "sample") return void outcomeChange({ action: "save-partner", projectId: "", copyFrom: "", profile: samplePartnerProfile(view().flaggedItems.map((i) => ({ id: i.id, name: i.name })), new Date().toISOString().slice(0, 10)) });
    if (what === "open" || what === "edit") return openPartnerWindow(el.dataset.id ?? "");
    if (what === "cancel") return closePartnerWindow();
    const root = document.getElementById("modal-root") as HTMLElement | null;
    if (!root) return;
    // Removing a partner (DECISIONS 104). The question says what goes with it. A partner with beneficiaries is removed together with them, only when none has a gift.
    if (what === "export") {
      const x = exportBeneficiary(state.beneficiaries, state.enrolments, state.allocations, state.benWin.id);
      if (!x) return;
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }));
      link.download = `${state.benWin.id}-data.json`;
      link.click();
      URL.revokeObjectURL(link.href);
    }
    if (what === "erase") {
      const confirm = (document.getElementById("rg-erase-confirm") as HTMLInputElement | null)?.value ?? "";
      void outcomeChange({ action: "ben-erase", id: state.benWin.id, confirm }).then(() => {
        if (lastError() !== "") return renderBenWindow(lastError());
        state.benWin = { ...state.benWin, open: false };
        renderBenWindow();
      });
    }
    if (what === "remove") {
      const id = state.partnerWin.id;
      const p = state.projects.find((x) => x.id === id);
      const own = state.outcomes.filter((o) => o.projectId === id).length;
      const places = state.nodes.filter((n) => n.projectId === id).length;
      const words = `${p?.name ?? "This partner"}${own || places ? `, its ${own} beneficiar${own === 1 ? "y" : "ies"} and ${places} location${places === 1 ? "" : "s"} and group${places === 1 ? "" : "s"}` : ""}`;
      void askSure(`Remove ${words}? This cannot be undone. A beneficiary with a gift allocated is never removed: release the gift first.`, "Remove the partner").then((yes) => { if (!yes) return;
      void outcomeChange({ action: "remove-partner", projectId: id, withBeneficiaries: own > 0 }).then(() => {
        if (lastError() !== "") { const box = document.getElementById("pf-error"); if (box) box.textContent = lastError(); return; }
        closePartnerWindow();
        state.message = `Removed ${p?.name ?? "the partner"}.`;
        draw();
      }); });
      return;
    }
    if (what === "add-contact") return void document.getElementById("pf-contacts")?.insertAdjacentHTML("beforeend", NEW_CONTACT_ROW);
    if (what === "add-doc") return void document.getElementById("pf-docs")?.insertAdjacentHTML("beforeend", NEW_DOC_ROW);
    // Adding or removing an extra field changes the organisation's list, so the form is drawn again with what was typed kept.
    if (what === "add-field" || what === "remove-field") {
      const draft = readForm();
      const name = what === "add-field" ? (document.getElementById("pf-newfield") as HTMLInputElement).value : (el.dataset.name ?? "");
      if (name.trim() === "") return;
      void outcomeChange({ action: what === "add-field" ? "add-partner-field" : "remove-partner-field", name }).then(() => {
        state.partnerWin.draft = draft;
        renderPartnerWindow(lastError());
      });
      return;
    }
    if (what === "save") {
      const profile = readForm();
      const w = state.partnerWin;
      const copyFrom = (document.getElementById("pf-copy") as HTMLSelectElement | null)?.value ?? "";
      // Rule (DECISIONS 461): when the name looks like another partner's, the answer is a question with a "Save as new" button, which sends the same save again.
      const send = (allowSimilar: boolean): void => void outcomeChange({ action: "save-partner", projectId: w.id, copyFrom, profile, ...(allowSimilar ? { allowSimilar: true } : {}) }).then(() => {
        if (lastError() !== "") {
          showSaveAnswer(document.getElementById("pf-error"), lastError(), () => send(true));
          dropSuperPlan(); // the partner was not saved, so it is not made a super partner either
          return;
        }
        const made = state.projects.find((p) => p.name.toLowerCase() === String(profile["name"] ?? "").trim().replace(/\s+/g, " ").toLowerCase());
        const wasNew = w.id === "";
        if (made) { w.id = made.id; state.openProject = made.id; }
        w.draft = null;
        // A new partner goes on to its agreements (DECISIONS 462: the older Structure tab is no longer a step). An edited one stays where it is and says it was saved.
        if (wasNew) w.tab = "agreements";
        renderPartnerWindow(wasNew ? "" : "Saved.", !wasNew);
        // Rule (DECISIONS 445): a new partner whose Super partner popup was filled in is made a super partner now that it has its id.
        if (made) void runSuperPlan(made.id).then(() => renderPartnerWindow("")); else dropSuperPlan();
      });
      send(false);
    }
  });
  // In the partner's benefits (line by line): choosing a benefit from the list adds its line, and the x takes a line off and puts the benefit back in the list.
  document.addEventListener("change", (e) => {
    const t = e.target as HTMLSelectElement | null;
    if (t?.id !== "pf-additem" || t.value === "") return;
    const opt = t.selectedOptions[0];
    const body = document.getElementById("pf-bentbody");
    if (!opt || !body) return;
    body.insertAdjacentHTML("beforeend", benefitRow(opt.value, opt.textContent ?? opt.value));
    opt.remove();
    t.value = "";
    document.getElementById("pf-benempty")?.setAttribute("hidden", "");
    (body.lastElementChild?.querySelector(".pf-cap") as HTMLInputElement | null)?.focus();
  });
}

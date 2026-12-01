/**
 * history-window.ts
 *
 * What it does: the allocation history window (DECISIONS 186): a pop-up for one gift or one place, outside the page that is redrawn. It shows the true state now (DECISIONS 187).
 * Who calls it: app/main.ts (installHistoryWindow, once) and app/draw/draw.ts through the clicks.
 * Depends on: app/state.ts, app/session/view.ts and app/gifts/history-window.ts.
 */

import { prioritySet } from "../../modules/08-assignment/priority-gifts";
import { enrolmentHistoryHtml, giftHistoryHtml, type HistoryData } from "../gifts/history-window";
import { allocateContext, syncAllocations } from "../../modules/09-allocation/allocation";
import { assignables, contextFrom } from "../../modules/08-assignment/assignment";
import { itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import { type SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { dropWindow, putWindow } from "../shared/windows";
import { state } from "../state";
import { view } from "../session/view";

function renderHistWindow(): void {
  const w = state.histWin;
  let root = document.getElementById("hist-root");
  if (!w.open) { dropWindow(root); return; }
  if (!root) { root = document.createElement("div"); root.id = "hist-root"; document.body.appendChild(root); }
  const wos = view().workOrders;
  const names = new Map(wos.map((x) => [x.itemId, x.itemName]));
  const gifts = new Map(assignables(contextFrom({ payRules: state.payRules, urgent: prioritySet(state.priorityGifts), workOrders: wos, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: new Date().toISOString().slice(0, 10), now: new Date().toISOString() })).map((u) => [u.key, { donor: u.w.supporterName, item: u.w.itemName, payments: u.payments }]));
  // The history shows the true state now (DECISIONS 187): an allocation of a parked plan, a child who has left or a withdrawn assignment is shown as ended before a run records it.
  const nowIso = new Date().toISOString();
  const actx = contextFrom({ payRules: state.payRules, urgent: prioritySet(state.priorityGifts), workOrders: wos, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: nowIso.slice(0, 10), now: nowIso, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, names.get(itemId) ?? ""), itemUnits: state.itemUnits, stock: state.allocations.stock });
  const pctx = allocateContext({ payRules: state.payRules, steps: state.allocationSteps, urgent: prioritySet(state.priorityGifts), assignments: state.assignments.records, assignables: assignables(actx), workOrders: wos, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, giftProjects: state.giftProjects, frameworks: state.frameworks, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, names.get(itemId) ?? ""), now: nowIso, itemUnits: state.itemUnits, behind: state.behind, graceDays: state.graceDays, renewalDays: state.renewalDays });
  const data: HistoryData = { allocations: syncAllocations(pctx, state.allocations).value.records, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, giftProjects: state.giftProjects, gifts, itemName: (id) => names.get(id) ?? id };
  putWindow(root, w.kind === "gift" ? giftHistoryHtml(data, w.id) : enrolmentHistoryHtml(data, w.id));
}

export function installHistoryWindow(): void {
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest?.("[data-hist]") as HTMLElement | null;
    if (!b) return;
    if (b.dataset.hist === "close") { state.histWin = { ...state.histWin, open: false }; return renderHistWindow(); }
    state.histWin = { open: true, kind: b.dataset.hist === "enrolment" ? "enrolment" : "gift", id: b.dataset.id ?? "" };
    renderHistWindow();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.histWin.open) { state.histWin = { ...state.histWin, open: false }; renderHistWindow(); }
  });
}

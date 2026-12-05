/**
 * demo-change.ts
 *
 * What it does: one change to the outcomes in the demo (not signed in): the same pure rules the server runs, applied to the shell state in the browser. It also settles confirmations on behalf of partners that hold a parked outcome.
 * Who calls it: app/outcomes/outcome-change.ts, when not signed in.
 * Depends on: app/state.ts, app/session/view.ts and the pure rules in modules/ (outcomes, projects, assignment, allocation, confirmation, progress, beneficiaries, enrolments, automation).
 */

import { setPayRule } from "../../modules/04b-commitments/pay-rules";
import { prioritySet, setManyPriority } from "../../modules/08-assignment/priority-gifts";
import { normaliseSteps, orderText } from "../../modules/09-allocation/order";
import { adoptLegacy, allocOptions, applyProjectAction, clearLegacy, allocateInNode, allocateInPartner } from "../../modules/06-projects/projects";
import { applyErasure } from "../../modules/07-beneficiaries/erasure";
import { sharedFor } from "../../modules/09-allocation/shared-work";
import { applyAllocationAction, allocateContext } from "../../modules/09-allocation/allocation";
import { applyProgressAction, emptyProgress } from "../../modules/12-progress/progress";
import { progressContext } from "../../modules/12-progress/context";
import { batchSizeOf } from "../../modules/08-assignment/batches";
import { applyConfirmationAction, confirmOnBehalf, emptyConfirmations, refusedBy } from "../../modules/11-confirmation/confirmation";
import { applyAssignmentAction, assignables, contextFrom, demandByItem } from "../../modules/08-assignment/assignment";
import { loadSampleSetup, realProjectsFor, wholeByItem, type SampleState, removeSampleSetup, removedSummaryText, sampleSummaryText } from "../../modules/07-beneficiaries/sample-setup";
import { poolMessage, settlePool } from "../../modules/07-beneficiaries/waiting";
import { applyEnrolmentAction, heldByBeneficiary, heldInCluster, itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import { applyBeneficiaryAction } from "../../modules/07-beneficiaries/beneficiaries";
import { addOutcomes, autoAllocate, perPeriodRule, releaseApprovals, moveAllocation, releaseAllocation, removeOutcome, removeUnused, setActive } from "../../modules/05-outcomes/outcomes";
import { allocatable } from "../../modules/04b-commitments/commitments";
import { applyOutcomeTypeAction } from "../../modules/05-outcomes/outcome-types";
import { ensureRefs } from "../../modules/05-outcomes/refs";
import { acceptPlace, upsertPlace } from "../../modules/14-locations/locations";
import { resolveArea } from "../../modules/14-locations/areas";
import { setItemKind, setItemKinds, setItemUnits } from "../../modules/02-project-rules/benefits";
import { setItemTimeline } from "../../modules/02-project-rules/timeline";
import { autoRulesOf, setAutoRule } from "../../modules/18-automation/rules";
import { sweepRecords } from "../../modules/18-automation/run";
import { applyKindAction, type SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { templatesDemo } from "../templates/templates-demo";
import { proposalsDemo } from "../proposals/proposals-demo";
import { outboxDemo } from "../communications/communications-demo";
import { governanceDemo } from "../governance/governance-ui";
import { state } from "../state";
import { view } from "../session/view";
import { applySiteAction } from "../../modules/09-allocation/received";
import { answerContinuation, answerMany, dropNewPlan } from "../../modules/04b-commitments/continuation";
import { chooseBenefit, clearBenefit } from "../../modules/04b-commitments/chosen-benefit";
import { setLastError, outcomeChange } from "./outcome-change";

// --- Rule (DECISIONS 231): parked outcomes confirm for their partner ---
// Rule (DECISIONS 231): a partner holding a parked outcome ready for the gift's benefit is confirmed for. Run after anything that changes assignments or stock.
function settleConfirmations(): void {
  state.confirmations = confirmOnBehalf(state.confirmations, state.assignments.records, state.allocations.stock ?? [], state.allocations.records, new Date().toISOString()).value;
}

// --- The demo switch: one request, one pure rule ---
export function demoChange(body: Record<string, unknown>): void {
      if (proposalsDemo(body)) return; // proposals (DECISIONS 414)
      if (governanceDemo(body)) return; // Governance (DECISIONS 515)
      if (outboxDemo(body)) return; // the communications outbox (DECISIONS 352)
      if (templatesDemo(body)) return; // the report templates (DECISIONS 350) are their own small subject
      const commitments = allocatable(state.workOrders, perPeriodRule(state.frameworks), new Date().toISOString().slice(0, 10));
      const at = new Date().toISOString();
      const str = (k: string) => String(body[k] ?? "");
      let error: string | undefined;
      // Outcome types (DECISIONS 103): the same pure rule the server uses.
      const kf = typeof body["action"] === "string" && (body["action"] as string).startsWith("kf-") ? applyKindAction(state.kindFeatures as SavedFeatures, body) : null;
      if (kf) { if ("error" in kf) error = kf.error; else state.kindFeatures = kf.value; }
      const ot = typeof body["action"] === "string" && (body["action"] as string).startsWith("ot-") ? applyOutcomeTypeAction(state.outcomeTypes, state.frameworks.map((f) => f.id), [...new Set(state.outcomes.map((o) => o.outcomeTypeId ?? "").filter((x) => x !== ""))], body) : null;
      // The Beneficiary register (DECISIONS 163): the same pure rule the server uses.
      if (body["action"] === "alloc-steps") { state.allocationSteps = normaliseSteps(body["steps"]); state.message = `Allocation order saved: ${orderText(state.allocationSteps)}.`; }
      if (body["action"] === "gift-priority") { const ks = Array.isArray(body["keys"]) ? (body["keys"] as unknown[]).map(String) : [String(body["key"] ?? "")]; state.priorityGifts = setManyPriority(state.priorityGifts, ks, body["on"] === true); state.message = body["on"] === true ? "Marked as priority: assigned and allocated first." : "Priority taken away."; }
      if (body["action"] === "ben-area") { // the demo does the same as the server (DECISIONS 275)
        const place = acceptPlace(body["location"]);
        if (!place || typeof body["area"] !== "string") error = "Choose a place from the list.";
        else { const r = resolveArea(state.beneficiaries, body["area"], place); state.beneficiaries = r.register; state.locations = upsertPlace(state.locations, place); state.message = `${r.changed} records now have the place ${place.name}.`; }
      }
      const bn = typeof body["action"] === "string" && (body["action"] as string).startsWith("ben-") ? applyBeneficiaryAction(state.beneficiaries, body, (id) => heldByBeneficiary(state.enrolments, id), new Date().toISOString().slice(0, 10)) : null;
      if (bn) { if ("error" in bn) error = bn.error; else { state.beneficiaries = bn.value; if (bn.message) state.message = bn.message; } }
      // Enrolments (DECISIONS 167): the same pure rule the server uses. The type of each item says who it takes and who comes first.
      const names = new Map(view().flaggedItems.map((i) => [i.id, i.name]));
      const en = typeof body["action"] === "string" && (body["action"] as string).startsWith("enr-") ? applyEnrolmentAction({ beneficiaries: state.beneficiaries, giftProjects: state.giftProjects, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, names.get(itemId) ?? ""), today: new Date().toISOString().slice(0, 10) }, state.enrolments, body) : null;
      if (en) { if ("error" in en) error = en.error; else state.enrolments = en.value; }
      // Erasing one beneficiary (DECISIONS 240): the same pure rule the server uses.
      const er = body["action"] === "ben-erase" ? applyErasure(state.beneficiaries, state.enrolments, state.allocations, body) : null;
      if (er) { if ("error" in er) error = er.error; else { state.beneficiaries = er.register; state.enrolments = er.enrolments; state.allocations = er.allocations; state.message = er.message; } }
      if (kf || bn || en || er) { /* a kind feature request or a register request, applied above */ }
      else if (ot) { if ("error" in ot) error = ot.error; else state.outcomeTypes = ot.types; }
      else switch (body["action"]) {
        case "add": { const r = addOutcomes(state.outcomes, { name: str("name"), count: Number(body["count"] ?? 1), type: str("type"), cohort: str("cohort"), frameworkId: str("frameworkId") }); if (!state.frameworks.some((f) => f.id === str("frameworkId"))) error = "Choose a framework for the outcome."; else if (r.error) error = r.error; else state.outcomes = r.value; break; }
        case "active": state.outcomes = setActive(state.outcomes, str("id"), body["active"] === true); break;
        case "remove": { const r = removeOutcome(state.outcomes, state.outcomeAllocations, str("id")); if (r.error) error = r.error; else state.outcomes = r.value; break; }
        case "auto": { const r = autoAllocate(commitments, state.outcomes, state.frameworks, state.outcomeAllocations, at, allocOptions(state.projects, state.graceDays, at.slice(0, 10), state.requireRef, state.giftProjects)); state.outcomeAllocations = r.outcomeAllocations; state.message = `Allocated ${r.allocated}, released ${r.released}, ${r.unallocated.length} waiting.`; break; }
        case "move": { const r = moveAllocation(state.outcomeAllocations, commitments, state.outcomes, state.frameworks, str("commitmentKey"), str("outcomeId"), at, allocOptions(state.projects, state.graceDays, at.slice(0, 10), state.requireRef, state.giftProjects).policy); if (r.error) error = r.error; else state.outcomeAllocations = r.value; break; }
        case "remove-many": { const r = removeUnused(state.outcomes, state.outcomeAllocations, Array.isArray(body["ids"]) ? (body["ids"] as string[]) : []); state.outcomes = r.value; state.message = `Removed ${r.removed}${r.kept ? `, kept ${r.kept} that hold commitments` : ""}.`; break; }
        case "allocate-in-node": { const r = allocateInNode(state.outcomeAllocations, commitments, state.outcomes, state.nodes, state.frameworks, str("commitmentKey"), str("nodeId"), at, allocOptions(state.projects, state.graceDays, at.slice(0, 10), state.requireRef, state.giftProjects).policy); if (r.error) error = r.error; else state.outcomeAllocations = r.value; break; }
        case "allocate-in-partner": { const r = allocateInPartner(state.outcomeAllocations, commitments, state.outcomes, state.projects, state.frameworks, str("commitmentKey"), str("projectId"), at, allocOptions(state.projects, state.graceDays, at.slice(0, 10), state.requireRef, state.giftProjects).policy); if (r.error) error = r.error; else state.outcomeAllocations = r.value; break; }
        case "adopt-legacy": { const r = adoptLegacy(state.outcomes, state.projects, str("projectId")); if (r.error) error = r.error; else { state.outcomes = r.value; state.message = `Moved ${r.moved} into the partner.`; } break; }
        case "clear-legacy": { const r = clearLegacy(state.outcomes, state.outcomeAllocations); state.outcomes = r.outcomes; state.outcomeAllocations = r.outcomeAllocations; state.message = `Removed ${r.removed} and released ${r.released} gift${r.released === 1 ? "" : "s"}.`; break; }
        case "asg-run": case "asg-confirm": case "asg-set": case "asg-unassign": case "asg-reset": { // Assignment (DECISIONS 170): the same pure rule the server uses.
          const wosA = view().workOrders;
          const namesA = new Map(wosA.map((w) => [w.itemId, w.itemName]));
          const ctx = contextFrom({ graceDays: state.graceDays, payRules: state.payRules, urgent: prioritySet(state.priorityGifts), refused: refusedBy(state.confirmations.records), workOrders: wosA, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: new Date().toISOString().slice(0, 10), now: new Date().toISOString(), enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, namesA.get(itemId) ?? ""), itemUnits: state.itemUnits, stock: state.allocations.stock });
          const r = applyAssignmentAction(ctx, state.assignments, body);
          if (!r) { error = "That request is not understood."; break; }
          if ("error" in r) { error = r.error; break; }
          state.assignments = r.value;
          if (body["action"] === "asg-reset") { state.confirmations = emptyConfirmations(); state.progress = emptyProgress(); }
          settleConfirmations();
          if (r.message) state.message = r.message;
          break;
        }
        case "prg-next": case "prg-reject": case "prg-undo": case "prg-close-batch": case "prg-open-batch": case "prg-reset": { // Progress after allocation (DECISIONS 232): the same pure rule the server uses.
          const wosP = view().workOrders;
          const namesP = new Map(wosP.map((w) => [w.itemId, w.itemName]));
          const actxP = contextFrom({ payRules: state.payRules, urgent: prioritySet(state.priorityGifts), workOrders: wosP, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: at.slice(0, 10), now: at, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, namesP.get(itemId) ?? ""), itemUnits: state.itemUnits, stock: state.allocations.stock });
          const fwOf = new Map(assignables(actxP).map((u) => [u.key, u.w.frameworkId ?? ""]));
          const pctx = progressContext({ shared: sharedFor({ allocations: state.allocations.records, frameworks: state.frameworks, frameworkOf: (k) => fwOf.get(k) ?? "", itemUnits: state.itemUnits }), assignments: state.assignments.records, allocations: state.allocations.records, frameworkOf: (k) => fwOf.get(k) ?? "", frameworks: state.frameworks, sizeOf: (id) => batchSizeOf(state.projects.find((x) => x.id === id)), today: at.slice(0, 10) });
          const r = applyProgressAction(pctx, state.progress, body, "Demo administrator", at);
          if (!r) { error = "That request is not understood."; break; }
          if ("error" in r) { error = r.error; break; }
          state.progress = r.value;
          if (r.message) state.message = r.message;
          break;
        }
        case "cnf-confirm": case "cnf-reject": case "cnf-confirm-batch": case "cnf-reject-batch": case "cnf-reset": { // Confirmation (DECISIONS 231): the same pure rule the server uses.
          const r = applyConfirmationAction(state.confirmations, state.assignments.records, body, "Demo administrator", at);
          if (!r) { error = "That request is not understood."; break; }
          if ("error" in r) { error = r.error; break; }
          state.confirmations = r.value;
          if (r.message) state.message = r.message;
          break;
        }
        case "plan-continuation-many": {
          const r = answerMany(state.workOrders, new Date().toISOString().slice(0, 10), (body["pairs"] ?? []) as [string, string][], state.payRules);
          const by = new Map(r.changed.map((w) => [w.key, w]));
          state.workOrders = state.workOrders.map((w) => by.get(w.key) ?? w);
          for (const [, gone] of r.done) {
            state.assignments = { ...state.assignments, records: dropNewPlan(state.assignments.records, gone) };
            state.confirmations = { ...state.confirmations, records: dropNewPlan(state.confirmations.records, gone) };
            state.allocations = { ...state.allocations, records: dropNewPlan(state.allocations.records, gone) };
          }
          state.message = `Joined ${r.done.length} sponsorships.`;
          break;
        }
        case "plan-continuation": { // the same pure rule the server uses (DECISIONS 383)
          const r = answerContinuation(state.workOrders, new Date().toISOString().slice(0, 10), String(body["oldSub"] ?? ""), String(body["newSub"] ?? ""), body["same"] === true, state.payRules);
          if ("error" in r) { error = r.error; break; }
          const changedBy = new Map(r.changed.map((w) => [w.key, w]));
          state.workOrders = state.workOrders.map((w) => changedBy.get(w.key) ?? w);
          if (body["same"] === true) {
            const gone = String(body["newSub"] ?? "");
            state.assignments = { ...state.assignments, records: dropNewPlan(state.assignments.records, gone) };
            state.confirmations = { ...state.confirmations, records: dropNewPlan(state.confirmations.records, gone) };
            state.allocations = { ...state.allocations, records: dropNewPlan(state.allocations.records, gone) };
          }
          break;
        }
        case "gift-benefit": { // the same pure rule the server uses (DECISIONS 384)
          const key = String(body["key"] ?? "");
          const r = body["clear"] === true ? clearBenefit(state.workOrders, key, (id) => ({ frameworkId: state.itemFramework[id] ?? "", categoryId: state.itemCategories[id] ?? "" })) : chooseBenefit(state.workOrders, key, String(body["itemId"] ?? ""), Number(body["units"]));
          if ("error" in r) { error = r.error; break; }
          const changedBy = new Map(r.changed.map((w) => [w.key, w]));
          state.workOrders = state.workOrders.map((w) => changedBy.get(w.key) ?? w);
          break;
        }
        case "alc-run": case "alc-set": case "alc-undo": case "alc-reset": case "alc-site": { // Allocation, the rewired Allocation (DECISIONS 175): the same pure rule the server uses.
          const wos = view().workOrders;
          const names2 = new Map(wos.map((w) => [w.itemId, w.itemName]));
          const nowIso = new Date().toISOString();
          const actx = contextFrom({ payRules: state.payRules, urgent: prioritySet(state.priorityGifts), workOrders: wos, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: nowIso.slice(0, 10), now: nowIso, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, names2.get(itemId) ?? ""), itemUnits: state.itemUnits, stock: state.allocations.stock });
          const pctx = allocateContext({ payRules: state.payRules, steps: state.allocationSteps, urgent: prioritySet(state.priorityGifts), assignments: state.assignments.records, assignables: assignables(actx), workOrders: wos, enrolments: state.enrolments.records, beneficiaries: state.beneficiaries.records, giftProjects: state.giftProjects, frameworks: state.frameworks, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, names2.get(itemId) ?? ""), now: nowIso, itemUnits: state.itemUnits, behind: state.behind, graceDays: state.graceDays, renewalDays: state.renewalDays });
          const r = applySiteAction(state.giftProjects, state.allocations, body) ?? applyAllocationAction(pctx, state.allocations, body);
          if (!r) { error = "That request is not understood."; break; }
          if ("error" in r) { error = r.error; break; }
          state.allocations = r.value;
          settleConfirmations();
          if (r.message) state.message = r.message;
          break;
        }
        case "sample-load": case "sample-remove": { // The sample setup (DECISIONS 168): the same pure rule the server uses.
          const cur = { partners: state.projects, giftProjects: state.giftProjects, partnerTypes: state.partnerTypes, register: state.beneficiaries, enrolments: state.enrolments, assignments: state.assignments, allocations: state.allocations };
          let next: SampleState = cur;
          if (body["action"] === "sample-load") {
            const r = loadSampleSetup({ items: view().flaggedItems.map((i) => ({ id: i.id, name: i.name })), realProjects: realProjectsFor(state.giftProjects, state.workOrders), whole: wholeByItem(view().workOrders, state.frameworks, state.itemUnits), demand: demandByItem(contextFrom({ payRules: state.payRules, urgent: prioritySet(state.priorityGifts), workOrders: view().workOrders, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, today: new Date().toISOString().slice(0, 10), now: new Date().toISOString() })), itemKinds: state.itemKinds, kindFeatures: state.kindFeatures as SavedFeatures, ...cur, today: new Date().toISOString().slice(0, 10) });
            if ("error" in r) { error = r.error; break; }
            next = r.value; state.message = sampleSummaryText(r.summary);
          } else {
            const r = removeSampleSetup(cur);
            next = r.value; state.message = removedSummaryText(r);
          }
          state.projects = next.partners; state.giftProjects = next.giftProjects; state.partnerTypes = next.partnerTypes; state.beneficiaries = next.register; state.enrolments = next.enrolments; if (next.assignments) state.assignments = next.assignments; if (next.allocations) state.allocations = next.allocations;
          break;
        }
        case "set-require-ref": state.requireRef = body["on"] === true; break;
        case "set-pay-rule": { const r = setPayRule(state.payRules, str("key"), body["value"]); if ("error" in r) error = r.error; else state.payRules = r.value; break; }
        case "set-renewal": { const n = Number(body["days"]); if (!Number.isInteger(n) || n < 0 || n > 365) error = "The renewal period is a whole number of days, from 0 to 365."; else state.renewalDays = n; break; }
        case "set-grace": { const n = Number(body["days"]); if (!Number.isInteger(n) || n < 0 || n > 90) error = "The grace period is a whole number of days, from 0 to 90."; else state.graceDays = n; break; }
        case "approve-release": { const due = releaseApprovals(state.outcomeAllocations, commitments, state.frameworks, allocOptions(state.projects, state.graceDays, at.slice(0, 10), state.requireRef, state.giftProjects).policy).find((x) => x.commitmentKey === str("commitmentKey")); if (!due) error = "That release is not due."; else state.outcomeAllocations = releaseAllocation(state.outcomeAllocations, due.commitmentKey); break; }
        case "release": state.outcomeAllocations = releaseAllocation(state.outcomeAllocations, str("commitmentKey")); break;
        case "item-icon": { const icon = str("icon"); const next = { ...state.itemIcons }; if (icon === "") delete next[str("itemId")]; else next[str("itemId")] = icon; state.itemIcons = next; break; }
        case "item-timeline": { const r = setItemTimeline(state.itemTimelines, str("itemId"), body["part"], body["value"]); if ("error" in r) error = r.error; else state.itemTimelines = r.value; break; }
        // The automatic work (DECISIONS 326), in the demo: the same rules the server uses.
        case "auto-rule": { const r = setAutoRule(state.autoRules, body["key"], body["value"]); if ("error" in r) error = r.error; else state.autoRules = r.value; break; }
        case "auto-note": state.autoLast = { at, by: "Demo administrator", text: str("text") }; break;
        case "auto-sweep": {
          const r = sweepRecords({ payRules: state.payRules, itemUnits: state.itemUnits, workOrders: view().workOrders, partners: state.projects, giftProjects: state.giftProjects, frameworks: state.frameworks, outcomeTypes: state.outcomeTypes, assignments: state.assignments, confirmations: state.confirmations, allocations: state.allocations, progress: state.progress, messages: state.partnerMessages, priorityGifts: state.priorityGifts, rules: state.autoRules }, at);
          state.assignments = r.assignments; state.confirmations = r.confirmations; state.partnerMessages = r.messages;
          state.message = `${r.reminded} reminder${r.reminded === 1 ? "" : "s"} left, ${r.moved} gift${r.moved === 1 ? "" : "s"} moved`;
          break;
        }
        case "auto-run": break; // done by demoAutoRun first, because it waits for the other requests
        case "item-units": { const r = setItemUnits(state.itemUnits, str("itemId"), body["units"]); if ("error" in r) error = r.error; else state.itemUnits = r.value; break; }
        case "item-kinds-accept": { const r = setItemKinds(state.itemKinds, body["kinds"]); if ("error" in r) error = r.error; else state.itemKinds = r.value; break; }
        case "item-kind": { const r = setItemKind(state.itemKinds, str("itemId"), str("kind")); if ("error" in r) error = r.error; else state.itemKinds = r.value; break; }
        default: {
          // Projects (DECISIONS 65): the same pure rule the server uses.
          const r = applyProjectAction({ projects: state.projects, nodes: state.nodes, outcomes: state.outcomes, partnerTypes: state.partnerTypes, partnerFields: state.partnerFields, giftProjects: state.giftProjects }, state.frameworks, body, new Date().toISOString().slice(0, 10), new Set(state.outcomeAllocations.map((x) => x.outcomeId)), (gpId, clusterId) => heldInCluster(state.enrolments, gpId, clusterId));
          if (!r) error = "That request is not understood.";
          else if (r.error) error = r.error;
          else { state.projects = r.state.projects; state.nodes = r.state.nodes; state.outcomes = r.state.outcomes; state.partnerTypes = r.state.partnerTypes; state.partnerFields = r.state.partnerFields; state.giftProjects = r.state.giftProjects; if (r.warning) state.message = r.warning; }
        }
      }
      // Rule (DECISIONS 246): after a change to the register, enrolments or a project, complete records are admitted and the waiting list is enrolled while there is room. The same pure rule the server uses.
      if (error === undefined) {
        const poolNames = new Map(view().flaggedItems.map((i) => [i.id, i.name]));
        const pool = settlePool({ giftProjects: state.giftProjects, rulesOf: (itemId) => itemRulesOf(state.itemKinds, state.kindFeatures as SavedFeatures, itemId, poolNames.get(itemId) ?? ""), today: new Date().toISOString().slice(0, 10) }, state.beneficiaries, state.enrolments);
        state.beneficiaries = pool.register; state.enrolments = pool.enrolments;
        if (poolMessage(pool)) state.message = [state.message, poolMessage(pool)].filter((x) => x).join(" ");
      }
      // Rule (DECISIONS 105): every outcome and allocation has an ID, in the demo too.
      const refs = ensureRefs({ outcomes: state.outcomes, outcomeAllocations: state.outcomeAllocations, counters: state.idCounters }, state.outcomeTypes);
      state.outcomes = refs.outcomes; state.outcomeAllocations = refs.outcomeAllocations; state.idCounters = refs.counters;
      setLastError(error ?? "");
      state.message = error ?? (body["action"] === "auto" || state.message !== "" ? state.message : "");
}

// --- The one demo request that waits ---
// Rule: the automatic run sends the other requests one after another, so it is the only demo change that has to wait. Every other one is done at once, so the page is drawn at once.
export async function demoAutoRun(): Promise<void> {
  const at = new Date().toISOString();
  const rules = autoRulesOf(state.autoRules);
  const did: string[] = [];
  if (rules.remind || state.frameworks.some((f) => f.moveAfterDays !== undefined)) { await outcomeChange({ action: "auto-sweep" }); did.push(`Reminders and moves: ${state.message}`); }
  if (rules.assign) { await outcomeChange({ action: "asg-run" }); did.push(`Assign: ${state.message || "done"}`); }
  if (rules.allocate) { await outcomeChange({ action: "alc-run" }); did.push(`Allocate: ${state.message || "done"}`); }
  if (did.length === 0) did.push("Nothing to do: reminders, Assign and Allocate are all off");
  state.autoLast = { at, by: "Demo administrator", text: `${did.join(". ")}.` };
  state.message = state.autoLast.text;
}

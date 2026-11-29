/**
 * sample.ts
 *
 * What it does: The sample setup and the sample scenario: invented data loaded and removed as one, for test organisations. Answers: sample-load, sample-remove, sample-scenario-load and sample-scenario-remove.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { buildScenario } from "../../07-beneficiaries/sample-scenario.js";
import { hasSample, loadSampleSetup, realProjectsFor, removeSampleSetup, removedSummaryText, sampleSummaryText, type SampleState, wholeByItem } from "../../07-beneficiaries/sample-setup.js";
import { assignables, contextFrom, demandByItem, emptyAssignments, runAssignment } from "../../08-assignment/assignment.js";
import { prioritySet } from "../../08-assignment/priority-gifts.js";
import { allocateContext, applyAllocationAction, emptyAllocations } from "../../09-allocation/allocation.js";
import { normaliseSteps } from "../../09-allocation/order.js";
import { stepsFor } from "../../12-progress/context.js";
import { addMessages } from "../../18-automation/messages.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- Which records belong to the sample gifts ---
const isSampleGift = (w: { supporterName?: string }): boolean => (w.supporterName ?? "").startsWith("Sample Supporter");
const sampleKeysOf = (wos: { key: string; subscriptionId?: string; supporterName?: string }[]): Set<string> => new Set(wos.filter(isSampleGift).flatMap((w) => [w.key, ...((w.subscriptionId ?? "") !== "" ? [`sub:${w.subscriptionId}`] : [])]));

// --- sampleScenarioRemove ---
// The sample scenario (DECISIONS 329, made safe in 330): records for the SAMPLE gifts only (donors named Sample Supporter), merged with what is there. It never touches a real gift, the workflows, the benefit connections, the days to fulfil or the automatic settings. sample-scenario-remove clears only the records of the sample gifts and the sample partners' messages.
export async function sampleScenarioRemove(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, S, save, reply } = c;
  const samplePartnerIds = new Set(S.projects.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id));
  const mine = sampleKeysOf(await d.store.listWorkOrders(org));
  S.assignments = { records: S.assignments.records.filter((x) => !mine.has(x.key)) };
  S.confirmations = { records: S.confirmations.records.filter((x) => !mine.has(x.key)) };
  S.allocations = { ...S.allocations, records: S.allocations.records.filter((x) => !mine.has(x.key)) };
  S.progress = { records: S.progress.records.filter((x) => !mine.has(x.key)) };
  await save({ ...config, assignments: S.assignments, confirmations: S.confirmations, allocations: S.allocations, progress: S.progress, partnerMessages: (config.partnerMessages ?? []).filter((m) => !samplePartnerIds.has(m.partnerId)), priorityGifts: (config.priorityGifts ?? []).filter((k) => !mine.has(k)) });
  return reply({ warning: "The sample scenario was removed: only the records of the sample gifts, and the sample partners' messages. Nothing else was touched." });
}

// --- sampleScenarioLoad ---
// Rule (DECISIONS 337): sample data may be LOADED only in an organisation marked test (a platform administrator marks it). Removing it is allowed anywhere, so sample data that is already there can be taken away.
export async function sampleScenarioLoad(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, fw, at, S, fail, save, reply } = c;
  if ((b["action"] === "sample-load" || b["action"] === "sample-scenario-load") && config.orgKind !== "test") return fail("Sample data can only be loaded in a test organisation. Ask a platform administrator to make one, or to mark this organisation as a test.");
  const samplePartnerIds = new Set(S.projects.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id));
  if (!hasSample({ giftProjects: S.giftProjects, register: S.beneficiaries })) return fail("Load the sample setup first.");
  const all = await d.store.listWorkOrders(org);
  const wosS = all.filter(isSampleGift); // Rule: the scenario sees only the sample gifts, so no real gift is assigned, answered, allocated or followed
  if (wosS.length === 0) return fail("There are no sample gifts. Upload the files in samples/world first.");
  if (fw.length === 0 || !wosS.some((w) => (w.frameworkId ?? "") !== "")) return fail("Set up the workflows first: on Workflows, add the standard workflows, suggest them from the item names, and apply them to the gifts.");
  const today = at.slice(0, 10);
  const namesS = new Map(wosS.map((w) => [w.itemId, w.itemName]));
  const ctxAt = (now: string) => contextFrom({ urgent: new Set<string>(), workOrders: wosS, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: now.slice(0, 10), now, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, rulesOf: (itemId: string) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesS.get(itemId) ?? ""), itemUnits: config.itemUnits });
  const units = assignables(ctxAt(at));
  const base = { ...emptyAllocations(), counter: S.allocations.counter }; // new outcome IDs carry on from the real ones, so none repeats
  const made = buildScenario({
    today, units: units.map((u) => ({ key: u.key, itemName: u.w.itemName, frameworkId: u.w.frameworkId ?? "" })),
    assign: (now) => runAssignment(ctxAt(now), emptyAssignments()).value,
    allocate: (given, now) => {
      const ctx = allocateContext({ steps: normaliseSteps(config.allocationSteps), urgent: new Set<string>(), assignments: given.records, assignables: assignables(ctxAt(now)), workOrders: wosS, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, giftProjects: S.giftProjects, frameworks: fw, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesS.get(itemId) ?? ""), now, ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}) });
      const r = applyAllocationAction(ctx, base, { action: "alc-run" });
      return r && "value" in r ? r.value : base;
    },
    stepsOf: (id) => { const s = stepsFor(fw.find((f) => f.id === id)); return { phases: s.phases.map((p) => ({ id: p.id, days: p.days })), review: s.review }; },
  });
  const mine = new Set(units.map((u) => u.key));
  // Merge: whatever the sample gifts had is replaced, every other record stays exactly as it was.
  S.assignments = { records: [...S.assignments.records.filter((x) => !mine.has(x.key)), ...made.assignments.records] };
  S.confirmations = { records: [...S.confirmations.records.filter((x) => !mine.has(x.key)), ...made.confirmations.records] };
  S.allocations = { ...S.allocations, records: [...S.allocations.records.filter((x) => !mine.has(x.key)), ...made.allocations.records], counter: Math.max(S.allocations.counter, made.allocations.counter) };
  S.progress = { records: [...S.progress.records.filter((x) => !mine.has(x.key)), ...made.progress.records] };
  const messages = addMessages((config.partnerMessages ?? []).filter((m) => !samplePartnerIds.has(m.partnerId)), made.partnerMessages.map(({ read: _r, ...m }) => m)).value;
  await save({ ...config, assignments: S.assignments, confirmations: S.confirmations, allocations: S.allocations, progress: S.progress, partnerMessages: messages, priorityGifts: [...new Set([...(config.priorityGifts ?? []), ...made.priorityGifts])] });
  return reply({ warning: `Sample scenario loaded for ${units.length} sample gifts: ${made.assignments.records.length} assigned, ${made.confirmations.records.length} answers, ${made.allocations.records.length} allocations, ${made.progress.records.length} steps, ${made.partnerMessages.length} messages. Your real gifts, workflows and settings were not touched.` });
}

// --- sampleSetup ---
// The sample setup (DECISIONS 168): invented partners, projects, clusters, beneficiaries and enrolments, loaded and removed as one.
export async function sampleSetup(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, fw, at, S, fail, save, reply } = c;
  if ((b["action"] === "sample-load" || b["action"] === "sample-scenario-load") && config.orgKind !== "test") return fail("Sample data can only be loaded in a test organisation. Ask a platform administrator to make one, or to mark this organisation as a test.");
  const state = { partners: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, register: S.beneficiaries, enrolments: S.enrolments, assignments: S.assignments, allocations: S.allocations };
  let message = "";
  let next: SampleState = state;
  if (b["action"] === "sample-load") {
    const wos = await d.store.listWorkOrders(org);
    const seen = new Map(wos.map((w) => [w.itemId, w.itemName]));
    const r = loadSampleSetup({ items: [...seen.entries()].map(([id, name]) => ({ id, name })), realProjects: realProjectsFor(S.giftProjects, wos), demand: demandByItem(contextFrom({ urgent: prioritySet(config.priorityGifts), workOrders: wos, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: at.slice(0, 10), now: at })), whole: wholeByItem(wos, fw, config.itemUnits), itemKinds: config.itemKinds ?? {}, kindFeatures: (config.kindFeatures ?? {}) as SavedFeatures, ...state, today: at.slice(0, 10) });
    if ("error" in r) return fail(r.error);
    next = r.value; message = sampleSummaryText(r.summary);
  } else {
    const r = removeSampleSetup(state);
    next = r.value; message = removedSummaryText(r);
  }
  ({ partners: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, register: S.beneficiaries, enrolments: S.enrolments } = next);
  if (next.assignments) S.assignments = next.assignments;
  if (next.allocations) S.allocations = next.allocations;
  await save({ ...config, projects: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, beneficiaries: S.beneficiaries, enrolments: S.enrolments, assignments: S.assignments, allocations: S.allocations });
  return reply({ warning: message });
}

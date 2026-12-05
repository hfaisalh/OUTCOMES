/**
 * sample.ts
 *
 * What it does: The sample setup and the sample scenario: invented data loaded and removed as one, for test organisations, including the funder scenarios of Proposals (DECISIONS 415). Answers: sample-load, sample-remove, sample-scenario-load and sample-scenario-remove.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { withSampleKept, withoutSampleKept } from "../../07-beneficiaries/sample-kept.js";
import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { isEmptyGovernance, isSampleGovernance, sampleGovernance } from "../../36-governance/sample.js";
import { emptyGovernance } from "../../36-governance/types.js";
import { applyTemplateAction } from "../../22-templates/templates.js";
import { buildScenario } from "../../07-beneficiaries/sample-scenario.js";
import { hasSample, loadSampleSetup, realProjectsFor, removeSampleSetup, removedSummaryText, sampleSummaryText, type SampleState, wholeByItem } from "../../07-beneficiaries/sample-setup.js";
import { assignables, contextFrom, demandByItem, emptyAssignments, runAssignment, suggestAssignments } from "../../08-assignment/assignment.js";
import { batchSizeOf, labelBatches } from "../../08-assignment/batches.js";
import { prioritySet } from "../../08-assignment/priority-gifts.js";
import { allocateContext, applyAllocationAction, emptyAllocations } from "../../09-allocation/allocation.js";
import { normaliseSteps } from "../../09-allocation/order.js";
import { stepsFor } from "../../12-progress/context.js";
import { addMessages } from "../../18-automation/messages.js";
import { type HttpResponse } from "../http.js";
import { isSampleGift } from "./sample-gifts.js";
import { buildSampleProposals, isSampleProposalId, withoutSampleFunders } from "../../29-proposals/sample-funders.js";
import { saveReleases } from "./proposals.js";
import { eligiblePartners } from "../../06-projects/projects.js";
import { isSampleLogin, sampleLogins } from "../sample-logins.js";
import type { OutCtx } from "./context.js";

// --- Which records belong to the sample gifts ---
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
  if ((b["action"] === "sample-load" || b["action"] === "sample-scenario-load") && config.orgKind !== "test") return fail("Sample data can only be loaded in a sandbox. Ask a platform administrator to make one, or to mark this organisation as a sandbox.");
  const samplePartnerIds = new Set(S.projects.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id));
  if (!hasSample({ giftProjects: S.giftProjects, register: S.beneficiaries })) return fail("Load the sample setup first.");
  const all = await d.store.listWorkOrders(org);
  // Rule: the scenario sees only invented gifts, so no real gift is assigned, answered, allocated or followed: the sample gifts, and (DECISIONS 438) the gifts a sandbox delegated to this one as its super partner.
  const wosS = all.filter((w) => isSampleGift(w) || w.upstream?.sample === true);
  if (wosS.length === 0) return fail("There are no sample gifts. Remove the sample data, then load it again.");
  if (fw.length === 0 || !wosS.some((w) => (w.frameworkId ?? "") !== "")) return fail("Set up the workflows first: on Workflows, add the standard workflows, suggest them from the item names, and apply them to the gifts.");
  const today = at.slice(0, 10);
  const namesS = new Map(wosS.map((w) => [w.itemId, w.itemName]));
  const ctxAt = (now: string) => contextFrom({ payRules: config.payRules, urgent: new Set<string>(), workOrders: wosS, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: now.slice(0, 10), now, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, rulesOf: (itemId: string) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesS.get(itemId) ?? ""), itemUnits: config.itemUnits });
  const units = assignables(ctxAt(at));
  // The gifts a funder watches (DECISIONS 420): those of a closed proposal are shown complete.
  const closed = new Set(S.proposals.records.filter((p) => p.closeOut).map((p) => p.id));
  const watched = new Map(wosS.filter((w) => w.proposal).map((w) => [w.subscriptionId ? `sub:${w.subscriptionId}` : w.key, closed.has(w.proposal!.id) ? "complete" as const : "any" as const]));
  // Rule (DECISIONS 438): the gifts a sandbox delegated to this one are followed too, so the journey across organisations can be seen: the first is taken to complete, the rest are answered and move on.
  [...new Set(wosS.filter((w) => w.upstream?.sample).map((w) => (w.subscriptionId ? `sub:${w.subscriptionId}` : w.key)))].sort().forEach((key, i) => watched.set(key, i === 0 ? "complete" : "any"));
  const base = { ...emptyAllocations(), counter: S.allocations.counter }; // new outcome IDs carry on from the real ones, so none repeats
  const made = buildScenario({
    today, units: units.map((u) => ({ key: u.key, itemName: u.w.itemName, frameworkId: u.w.frameworkId ?? "" })),
    assign: (now) => {
      const r = runAssignment(ctxAt(now), emptyAssignments()).value;
      // Rule (DECISIONS 420): a funder's gift whose workflow only suggests a partner is confirmed as a person would, so the funder sees it move on.
      const have = new Set(r.records.map((x) => x.key));
      const extra = suggestAssignments(ctxAt(now), r).filter((s) => watched.has(s.key) && s.partnerId !== "" && !have.has(s.key)).map((s) => ({ key: s.key, partnerId: s.partnerId, giftProjectId: s.projectId, itemId: s.itemId, parts: s.parts, how: "manual" as const, at: now, ...(s.group ? { group: s.group } : {}) }));
      return { records: labelBatches([...r.records, ...extra], (id) => batchSizeOf(S.projects.find((p) => p.id === id))) };
    },
    allocate: (given, now) => {
      const ctx = allocateContext({ payRules: config.payRules, steps: normaliseSteps(config.allocationSteps), urgent: new Set<string>(), assignments: given.records, assignables: assignables(ctxAt(now)), workOrders: wosS, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, giftProjects: S.giftProjects, frameworks: fw, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesS.get(itemId) ?? ""), now, ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}) });
      const r = applyAllocationAction(ctx, base, { action: "alc-run" });
      return r && "value" in r ? r.value : base;
    },
    stepsOf: (id) => { const s = stepsFor(fw.find((f) => f.id === id)); return { phases: s.phases.map((p) => ({ id: p.id, days: p.days })), review: s.review }; },
    shown: watched, // a funder watches these (DECISIONS 420)
  });
  const mine = new Set(units.map((u) => u.key));
  // Merge: whatever the sample gifts had is replaced, every other record stays exactly as it was.
  S.assignments = { records: [...S.assignments.records.filter((x) => !mine.has(x.key)), ...made.assignments.records] };
  S.confirmations = { records: [...S.confirmations.records.filter((x) => !mine.has(x.key)), ...made.confirmations.records] };
  S.allocations = { ...S.allocations, records: [...S.allocations.records.filter((x) => !mine.has(x.key)), ...made.allocations.records], counter: Math.max(S.allocations.counter, made.allocations.counter) };
  S.progress = { records: [...S.progress.records.filter((x) => !mine.has(x.key)), ...made.progress.records] };
  const messages = addMessages((config.partnerMessages ?? []).filter((m) => !samplePartnerIds.has(m.partnerId)), made.partnerMessages.map(({ read: _r, ...m }) => m)).value;
  // Rule (DECISIONS 514): a sandbox with no templates gets the starter set with the scenario, so Communications can build the messages that are due and they can be approved. Templates already there are never touched.
  if (S.templates.records.length === 0) { const t = applyTemplateAction(S.templates, { action: "tpl-starters" }, "Sample", at); if (t && !("error" in t)) S.templates = t.value; }
  await save({ ...config, templates: S.templates, assignments: S.assignments, confirmations: S.confirmations, allocations: S.allocations, progress: S.progress, partnerMessages: messages, priorityGifts: [...new Set([...(config.priorityGifts ?? []), ...made.priorityGifts])] });
  return reply({ warning: `Sample scenario loaded for ${units.length} sample gifts: ${made.assignments.records.length} assigned, ${made.confirmations.records.length} answers, ${made.allocations.records.length} allocations, ${made.progress.records.length} steps, ${made.partnerMessages.length} messages. Your real gifts, workflows and settings were not touched.` });
}

// --- sampleSetup ---
// The sample setup (DECISIONS 168): invented partners, projects, clusters, beneficiaries and enrolments, loaded and removed as one.
export async function sampleSetup(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, fw, at, S, a, fail, save, reply } = c;
  if ((b["action"] === "sample-load" || b["action"] === "sample-scenario-load") && config.orgKind !== "test") return fail("Sample data can only be loaded in a sandbox. Ask a platform administrator to make one, or to mark this organisation as a sandbox.");
  const state = { partners: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, register: S.beneficiaries, enrolments: S.enrolments, assignments: S.assignments, allocations: S.allocations };
  let message = "";
  let next: SampleState = state;
  let sampleGiftsCleared: { gifts: number; keys: Set<string> } | null = null;
  let logins = config.logins; // the sign-ins, with the sample people added or taken away
  let governance = config.governance; // Governance, with its sample added or taken away (DECISIONS 515)
  if (b["action"] === "sample-load") {
    const wos = await d.store.listWorkOrders(org);
    const seen = new Map(wos.map((w) => [w.itemId, w.itemName]));
    const r = loadSampleSetup({ items: [...seen.entries()].map(([id, name]) => ({ id, name })), realProjects: realProjectsFor(S.giftProjects, wos), demand: demandByItem(contextFrom({ payRules: config.payRules, urgent: prioritySet(config.priorityGifts), workOrders: wos, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: at.slice(0, 10), now: at })), whole: wholeByItem(wos, fw, config.itemUnits), itemKinds: config.itemKinds ?? {}, kindFeatures: (config.kindFeatures ?? {}) as SavedFeatures, ...state, today: at.slice(0, 10) });
    if ("error" in r) return fail(r.error);
    next = { ...r.value, register: withSampleKept(r.value.register, at) }; message = sampleSummaryText(r.summary); // one removed record to try (DECISIONS 508)
    // Rule (DECISIONS 415): the funder scenarios come with the sample setup: sample funders, four proposals at four stages, and the work orders their payments released, which are sample gifts.
    const samplePartners = next.partners.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id);
    const f = buildSampleProposals(S.proposals, { items: [...seen.entries()].map(([id, name]) => ({ id, name })), partnerIds: samplePartners, today: at.slice(0, 10), at, canDeliver: (pid, itemId) => eligiblePartners(next.partners, itemId, at.slice(0, 10)).some((p) => p.id === pid) });
    if ("error" in f) message += ` The funder scenarios were not made: ${f.error}`;
    else { S.proposals = f.value; const made = await saveReleases(d, org, config, f.releases); message += ` Funders: 3 sample funders and 4 proposals at different stages, with ${made} work orders released by their payments, and 4 funder payments waiting to be counted.`; }
    // Rule (DECISIONS 419): a sign-in for each sample partner and three for each sample funder, with no usable password until an administrator gives one.
    const people = sampleLogins(config.logins ?? [], next.partners.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => ({ id: p.id, name: p.name })), S.proposals.funders.filter((x) => x.name.startsWith("Sample Supporter")));
    logins = [...(config.logins ?? []), ...people];
    if (people.length) message += ` Users: ${people.length} sample sign-ins (partners and funders). Press New password on one to try it.`;
    // Rule (DECISIONS 515): Governance gets a sample too, only where nobody has started it: a confirmed profile, a protocol, two mandates, a draft call and two due diligence files.
    if (isEmptyGovernance(config.governance)) { const sp = next.partners.find((p) => (p.reference ?? "").startsWith("SAMPLE-")), sf = S.proposals.funders.find((x) => x.name.startsWith("Sample Supporter")); governance = sampleGovernance(at, sp && { id: sp.id, name: sp.name }, sf && { id: sf.id, name: sf.name }, a.claims.name); message += " Governance: a sample profile, protocol, two mandates, a draft call and two due diligence files."; }
  } else {
    const r = removeSampleSetup(state);
    next = { ...r.value, register: withoutSampleKept(r.value.register) }; message = removedSummaryText(r);
    // The sample funders and proposals go too, with the work orders their payments released. Real funders and proposals stay.
    S.proposals = withoutSampleFunders(S.proposals);
    const all = await d.store.listWorkOrders(org);
    const released = all.filter((w) => w.proposal && isSampleProposalId(w.proposal.id)).map((w) => w.key);
    if (released.length > 0) await d.store.deleteWorkOrders(org, released);
    message += " The sample funders and proposals were removed.";
    // The sample sign-ins go too (DECISIONS 419). Found by their reserved address, so no real person is touched.
    const before = (config.logins ?? []).length;
    logins = (config.logins ?? []).filter((l) => !isSampleLogin(l));
    if (logins.length < before) message += ` ${before - logins.length} sample sign-ins were removed.`;
    if (isSampleGovernance(config.governance)) { governance = emptyGovernance(); message += " The sample Governance records were removed."; } // only while the profile is still the sample one
    // Rule (DECISIONS 416): in a sandbox the sample is one set, so its gifts go too, with every record made from them (the scenario's assignments, answers, allocations and steps, priority marks and the sample partners' messages). Loading again brings a fresh set. Elsewhere the gifts are never deleted.
    if (config.orgKind === "test") {
      const gifts = all.filter(isSampleGift);
      const mine = sampleKeysOf(gifts);
      S.assignments = { records: (next.assignments ?? S.assignments).records.filter((x) => !mine.has(x.key)) };
      S.allocations = { ...(next.allocations ?? S.allocations), records: (next.allocations ?? S.allocations).records.filter((x) => !mine.has(x.key)) };
      S.confirmations = { records: S.confirmations.records.filter((x) => !mine.has(x.key)) };
      S.progress = { records: S.progress.records.filter((x) => !mine.has(x.key)) };
      next = { ...next, assignments: S.assignments, allocations: S.allocations };
      const left = gifts.map((w) => w.key).filter((k) => !released.includes(k));
      if (left.length > 0) await d.store.deleteWorkOrders(org, left);
      sampleGiftsCleared = { gifts: gifts.length, keys: mine };
      message += ` The ${gifts.length} sample gifts were removed too; Load sample setup brings a fresh set.`;
    }
  }
  ({ partners: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, register: S.beneficiaries, enrolments: S.enrolments } = next);
  if (next.assignments) S.assignments = next.assignments;
  if (next.allocations) S.allocations = next.allocations;
  const cleared = sampleGiftsCleared as { gifts: number; keys: Set<string> } | null;
  const samplePartnerIds = new Set(state.partners.filter((p) => (p.reference ?? "").startsWith("SAMPLE-")).map((p) => p.id));
  await save({ ...config, projects: S.projects, giftProjects: S.giftProjects, partnerTypes: S.partnerTypes, beneficiaries: S.beneficiaries, enrolments: S.enrolments, assignments: S.assignments, allocations: S.allocations, proposals: S.proposals, ...(logins ? { logins } : {}), ...(governance ? { governance } : {}),
    ...(cleared ? { confirmations: S.confirmations, progress: S.progress, priorityGifts: (config.priorityGifts ?? []).filter((k) => !cleared.keys.has(k)), partnerMessages: (config.partnerMessages ?? []).filter((m) => !samplePartnerIds.has(m.partnerId)) } : {}) });
  return reply({ warning: message });
}

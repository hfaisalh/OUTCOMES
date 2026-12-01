/**
 * automation.ts
 *
 * What it does: The automatic work and feature switches: feature-set, auto-rule, auto-note, auto-sweep and auto-run. Answers: feature-set, auto-rule, auto-note, auto-sweep and auto-run.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { setAutoRule } from "../../18-automation/rules.js";
import { sweepRecords } from "../../18-automation/run.js";
import { resolvedFeatures, setFeature } from "../../20-platform/features.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";
import { runAutomation } from "./run-automation.js";

// --- featureSet ---
// A feature switch (DECISIONS 332): switching a feature on or off for this organisation.
export async function featureSet(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fail, save, reply } = c;
  const r = setFeature(config.features, b["id"], b["on"]);
  if ("error" in r) return fail(r.error);
  await save({ ...config, features: r.value });
  Object.assign(config, { features: r.value });
  return reply({ features: resolvedFeatures(r.value) });
}

// --- autoRule ---
// The automatic work (DECISIONS 326). auto-rule sets one setting. auto-sweep reminds partners and moves unanswered gifts. auto-note keeps what the last run did. auto-run does all of it (see runAutomation below).
export async function autoRule(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fail, save, reply } = c;
  const r = setAutoRule(config.autoRules, b["key"], b["value"]);
  if ("error" in r) return fail(r.error);
  await save({ ...config, autoRules: r.value });
  return reply({ autoRules: r.value });
}

// --- autoNote ---
export async function autoNote(c: OutCtx): Promise<HttpResponse> {
  const { a, config, str, at, save, reply } = c;
  await save({ ...config, autoLast: { at, by: a.claims.name, text: str("text").slice(0, 400) } });
  return reply({ autoLast: { at, by: a.claims.name, text: str("text").slice(0, 400) } });
}

// --- autoSweep ---
export async function autoSweep(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, fw, at, S, save, reply } = c;
  const r = sweepRecords({ payRules: config.payRules, itemUnits: config.itemUnits ?? {}, workOrders: await d.store.listWorkOrders(org), partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, assignments: S.assignments, confirmations: S.confirmations, allocations: S.allocations, progress: S.progress, messages: config.partnerMessages ?? [], ...(config.priorityGifts ? { priorityGifts: config.priorityGifts } : {}), ...(config.autoRules ? { rules: config.autoRules } : {}) }, at);
  S.confirmations = r.confirmations; S.assignments = r.assignments;
  await save({ ...config, confirmations: S.confirmations, assignments: S.assignments, partnerMessages: r.messages });
  return reply({ warning: `${r.reminded} reminder${r.reminded === 1 ? "" : "s"} left, ${r.moved} gift${r.moved === 1 ? "" : "s"} moved` });
}

// --- autoRun ---
export async function autoRun(c: OutCtx): Promise<HttpResponse> {
  const { req, d, org, a } = c;
return runAutomation(req, d, org, a.claims.name);
}

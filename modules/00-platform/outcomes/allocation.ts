/**
 * allocation.ts
 *
 * What it does: Allocation (alc-*), the order a gift looks for a place in, and the Priority mark on a gift. Answers: alc-*, alloc-steps and gift-priority.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { assignables, contextFrom } from "../../08-assignment/assignment.js";
import { prioritySet, setManyPriority } from "../../08-assignment/priority-gifts.js";
import { allocateContext, applyAllocationAction } from "../../09-allocation/allocation.js";
import { normaliseSteps, orderText } from "../../09-allocation/order.js";
import { type HttpResponse } from "../http.js";
import { applySiteAction } from "../../09-allocation/received.js";
import type { OutCtx } from "./context.js";

// --- allocationAction ---
// Allocation, the rewired Allocation (DECISIONS 175): the same pure rule the demo uses. An assigned gift fills an open place (an enrolment) or creates an outcome. Results are separate records, so they can be reset.
export async function allocationAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, fw, at, S, behind, fail, save, reply, settleConfirmations } = c;
  const wos = await d.store.listWorkOrders(org);
  const names = new Map(wos.map((w) => [w.itemId, w.itemName]));
  const actx = contextFrom({ payRules: config.payRules, urgent: prioritySet(config.priorityGifts), workOrders: wos, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: at.slice(0, 10), now: at, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, names.get(itemId) ?? ""), itemUnits: config.itemUnits, stock: S.allocations.stock });
  const ctx = allocateContext({ payRules: config.payRules, steps: normaliseSteps(config.allocationSteps), urgent: prioritySet(config.priorityGifts), assignments: S.assignments.records, assignables: assignables(actx), workOrders: wos, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, giftProjects: S.giftProjects, frameworks: fw, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, names.get(itemId) ?? ""), now: at, behind, graceDays: S.graceDays, renewalDays: S.renewalDays, ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}) });
  const r = applySiteAction(S.giftProjects, S.allocations, b) ?? applyAllocationAction(ctx, S.allocations, b); // alc-site: where an outcome was delivered (DECISIONS 375)
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.allocations = r.value;
  settleConfirmations(); // new parked outcomes can confirm waiting assignments
  await save({ ...config, allocations: S.allocations, confirmations: S.confirmations });
  return reply({ ...(r.message ? { warning: r.message } : {}) });
}

// --- allocationSteps ---
// Rule (DECISIONS 293): the order a gift looks for a place in, as the organisation set it. A list that is damaged is repaired, never refused.
export async function allocationSteps(c: OutCtx): Promise<HttpResponse> {
  const { config, b, save, reply } = c;
  const next = normaliseSteps(b["steps"]);
  await save({ ...config, allocationSteps: next });
  config.allocationSteps = next;
  return reply({ warning: `Allocation order saved: ${orderText(next)}.` });
}

// --- giftPriority ---
// Rule (DECISIONS 284): a gift is marked Priority, or the mark is taken away. It only changes the order of assignment and allocation.
export async function giftPriority(c: OutCtx): Promise<HttpResponse> {
  const { config, b, str, fail, save, reply } = c;
  // One gift (key) or several at once (keys, from the bulk bar).
  const keys = (Array.isArray(b["keys"]) ? (b["keys"] as unknown[]) : [str("key")]).filter((k): k is string => typeof k === "string" && k !== "").slice(0, 500);
  if (keys.length === 0) return fail("Choose a gift.");
  const next = setManyPriority(config.priorityGifts, keys, b["on"] === true);
  await save({ ...config, priorityGifts: next });
  config.priorityGifts = next;
  const one = keys.length === 1;
  return reply({ warning: b["on"] === true ? (one ? "Marked as priority: assigned and allocated first." : `Marked ${keys.length} gifts as priority: assigned and allocated first.`) : (one ? "Priority taken away." : `Priority taken away from ${keys.length} gifts.`) });
}

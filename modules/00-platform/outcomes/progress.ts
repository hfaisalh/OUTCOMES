/**
 * progress.ts
 *
 * What it does: Progress after allocation (prg-*). Answers: prg-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { assignables, contextFrom } from "../../08-assignment/assignment.js";
import { batchSizeOf } from "../../08-assignment/batches.js";
import { prioritySet } from "../../08-assignment/priority-gifts.js";
import { sharedFor } from "../../09-allocation/shared-work.js";
import { progressContext, standings } from "../../12-progress/context.js";
import { applyProgressAction } from "../../12-progress/progress.js";
import { sentBackFor } from "../../18-automation/input.js";
import { addMessages } from "../../18-automation/messages.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- progressAction ---
// Progress after allocation (DECISIONS 232): a person takes the next step of a gift, takes one back, or closes a batch. The same pure rule the demo uses.
export async function progressAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, b, str, fw, at, S, fail, save, reply } = c;
  const wosP = await d.store.listWorkOrders(org);
  const namesP = new Map(wosP.map((w) => [w.itemId, w.itemName]));
  const actxP = contextFrom({ payRules: config.payRules, urgent: prioritySet(config.priorityGifts), workOrders: wosP, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: at.slice(0, 10), now: at, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesP.get(itemId) ?? ""), itemUnits: config.itemUnits, stock: S.allocations.stock });
  const fwOf = new Map(assignables(actxP).map((u) => [u.key, u.w.frameworkId ?? ""]));
  const sharedP = sharedFor({ allocations: S.allocations.records, frameworks: fw, frameworkOf: (k) => fwOf.get(k) ?? "", ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}) }); // Rule (DECISIONS 342): a shared outcome is one piece of work
  const pctx = progressContext({ shared: sharedP, assignments: S.assignments.records, allocations: S.allocations.records, frameworkOf: (k) => fwOf.get(k) ?? "", frameworks: fw, sizeOf: (id) => batchSizeOf(S.projects.find((x) => x.id === id)), today: at.slice(0, 10) });
  const r = applyProgressAction(pctx, S.progress, b, a.claims.name, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.progress = r.value;
  // Rule (DECISIONS 326): work sent back is told to the partner, with the reason and the last day.
  let toldP = config.partnerMessages ?? [];
  if (b["action"] === "prg-reject") {
    const st = standings({ shared: sharedP, assignments: S.assignments.records, allocations: S.allocations.records, frameworkOf: (k) => fwOf.get(k) ?? "", frameworks: fw, sizeOf: (id) => batchSizeOf(S.projects.find((x) => x.id === id)), today: at.slice(0, 10) }, S.progress.records).find((x) => x.key === str("key"));
    const m = sentBackFor(S.assignments.records.find((x) => x.key === str("key")), st, assignables(actxP).find((u) => u.key === str("key"))?.w.itemName ?? "your gift", at);
    if (m) toldP = addMessages(toldP, [m]).value;
  }
  await save({ ...config, progress: S.progress, partnerMessages: toldP });
  return reply({ ...(r.message ? { warning: r.message } : {}) });
}

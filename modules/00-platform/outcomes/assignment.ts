/**
 * assignment.ts
 *
 * What it does: Assignment (asg-*): the same pure rule the demo uses, stamped with the agreement in force. Answers: asg-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { applyAssignmentAction, contextFrom } from "../../08-assignment/assignment.js";
import { prioritySet } from "../../08-assignment/priority-gifts.js";
import { emptyConfirmations, refusedBy } from "../../11-confirmation/confirmation.js";
import { emptyProgress } from "../../12-progress/progress.js";
import { newBatchMessages } from "../../18-automation/input.js";
import { addMessages } from "../../18-automation/messages.js";
import { stampAgreements } from "../../19-agreements/agreements.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- assignmentAction ---
// Assignment (DECISIONS 170): the same pure rule the demo uses. The workflow decides automatic or suggested, and whether a person may reassign. Results are separate records, so they can be reset.
export async function assignmentAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, fw, at, S, fail, save, reply, settleConfirmations } = c;
  const wosA = await d.store.listWorkOrders(org);
  const namesA = new Map(wosA.map((w) => [w.itemId, w.itemName]));
  const ctx = contextFrom({ graceDays: S.graceDays, payRules: config.payRules, urgent: prioritySet(config.priorityGifts), refused: refusedBy(S.confirmations.records), workOrders: wosA, partners: S.projects, giftProjects: S.giftProjects, frameworks: fw, outcomeTypes: S.outcomeTypes, today: at.slice(0, 10), now: at, enrolments: S.enrolments.records, beneficiaries: S.beneficiaries.records, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, namesA.get(itemId) ?? ""), itemUnits: config.itemUnits, stock: S.allocations.stock });
  const r = applyAssignmentAction(ctx, S.assignments, b);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  const beforeAsg = S.assignments.records;
  // Rule (DECISIONS 343): each assignment records the agreement in force on the day it was made.
  S.assignments = { ...r.value, records: stampAgreements(r.value.records, S.agreements.records) };
  if (b["action"] === "asg-reset") { S.confirmations = emptyConfirmations(); S.progress = emptyProgress(); } // no assignments, so no answers and no steps
  settleConfirmations();
  // Rule (DECISIONS 326): a partner is told when gifts are assigned to it.
  const told = addMessages(config.partnerMessages ?? [], newBatchMessages(beforeAsg, S.assignments.records, at)).value;
  await save({ ...config, assignments: S.assignments, confirmations: S.confirmations, progress: S.progress, agreements: S.agreements, partnerMessages: told });
  return reply({ ...(r.message ? { warning: r.message } : {}) });
}

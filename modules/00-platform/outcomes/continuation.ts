/**
 * continuation.ts
 *
 * What it does: a person's answer to "is this the same sponsorship?" (DECISIONS 383): plan-continuation.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rules in modules/04b-commitments/continuation.ts.
 * Data flow: the two plan IDs and yes or no in; the new plan's work orders changed and, on yes, any records made for the new plan dropped.
 */

import { answerContinuation, dropNewPlan } from "../../04b-commitments/continuation.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function continuationAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, str, at, S, fail, save, reply } = c;
  const newSub = str("newSub");
  const same = b["same"] === true;
  const r = answerContinuation(await d.store.listWorkOrders(org), at.slice(0, 10), str("oldSub"), newSub, same, config.payRules);
  if ("error" in r) return fail(r.error);
  await d.store.saveWorkOrders(org, r.changed);
  if (same) {
    S.assignments = { ...S.assignments, records: dropNewPlan(S.assignments.records, newSub) };
    S.confirmations = { ...S.confirmations, records: dropNewPlan(S.confirmations.records, newSub) };
    S.allocations = { ...S.allocations, records: dropNewPlan(S.allocations.records, newSub) };
    S.progress = { ...S.progress, records: dropNewPlan(S.progress.records, newSub) };
  }
  await save({ ...config, assignments: S.assignments, confirmations: S.confirmations, allocations: S.allocations, progress: S.progress });
  return reply({ warning: same ? "Joined: the sponsorship carries on with the same beneficiary and partner." : "Noted: treated as a new gift." });
}

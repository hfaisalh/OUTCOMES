/**
 * gift-benefit.ts
 *
 * What it does: gives one gift a benefit by hand, or takes it back (DECISIONS 384): gift-benefit.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rules in modules/04b-commitments/chosen-benefit.ts.
 * Data flow: a payment's key, the benefit and units (or "clear") in; the gift's work orders changed and any partner choice made under the old benefit dropped.
 * Rule: once a partner has accepted the gift, or it is allocated, the benefit can no longer change.
 */

import { chooseBenefit, clearBenefit, giftOf } from "../../04b-commitments/chosen-benefit.js";
import { frameworkByItem } from "../../02-project-rules/categories.js";
import { setupOf } from "../store.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function giftBenefitAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, str, S, fail, save, reply } = c;
  const orders = await d.store.listWorkOrders(org);
  const first = giftOf(orders, str("key"))[0];
  if (!first) return fail("That gift was not found.");
  const assignKey = first.subscriptionId !== "" ? `sub:${first.subscriptionId}` : first.key;
  if (S.confirmations.records.some((x) => x.key === assignKey && x.answer === "confirmed") || S.allocations.records.some((x) => x.key === assignKey)) return fail("A partner has accepted this gift, or it is allocated, so its benefit can no longer change.");
  const routes = frameworkByItem(setupOf(config));
  const r = b["clear"] === true ? clearBenefit(orders, first.key, (id) => ({ frameworkId: routes[id] ?? "", categoryId: config.itemMap[id] ?? "" })) : chooseBenefit(orders, first.key, str("itemId"), Number(b["units"]));
  if ("error" in r) return fail(r.error);
  await d.store.saveWorkOrders(org, r.changed);
  S.assignments = { ...S.assignments, records: S.assignments.records.filter((x) => x.key !== assignKey) };
  S.confirmations = { ...S.confirmations, records: S.confirmations.records.filter((x) => x.key !== assignKey) };
  await save({ ...config, assignments: S.assignments, confirmations: S.confirmations });
  return reply({ warning: b["clear"] === true ? "Back to the CRM item." : "Saved: this gift now follows the benefit you chose." });
}

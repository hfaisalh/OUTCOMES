/**
 * undo.ts
 *
 * What it does: says which uploaded Salesforce lines may be taken out again (DECISIONS 386).
 * Who calls it: modules/00-platform/outcomes/salesforce.ts. Depends on: the work order type only. Pure.
 *
 * Rules:
 * - Rule: only lines this preset made can be removed. CRM gifts are never touched.
 * - Rule: a gift that work has started on (assigned, answered, allocated, a step taken or a message made) stays, and so does every payment of its plan.
 */

import type { WorkOrder } from "../01c-crm-connector/work-orders.js";

export function removableLines(orders: WorkOrder[], workedOn: Set<string>): { remove: string[]; kept: number } {
  const mine = orders.filter((w) => w.source === "salesforce");
  const remove = mine.filter((w) => !workedOn.has(w.key) && !(w.subscriptionId !== "" && workedOn.has(`sub:${w.subscriptionId}`))).map((w) => w.key);
  return { remove, kept: mine.length - remove.length };
}

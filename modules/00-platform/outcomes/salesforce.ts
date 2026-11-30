/**
 * salesforce.ts
 *
 * What it does: takes uploaded Salesforce gifts out again (DECISIONS 386): sf-remove.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rule in modules/28-salesforce-import/undo.ts.
 * Data flow: the saved work orders and every record of work on them in; the untouched Salesforce lines are deleted with their review entries.
 * Rule: it needs permission to change settings, the same as uploading. A gift with any work on it stays.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { removableLines } from "../../28-salesforce-import/undo.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

export async function salesforceRemoveAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, S, fail, reply } = c;
  if (!a.claims.perms.includes(P.settings)) return fail("Only someone who may change settings can remove an upload.");
  const outbox = (config.outbox as { messages?: { key?: string }[] } | undefined)?.messages ?? [];
  const records: { key?: string; commitmentKey?: string }[] = [...S.assignments.records, ...S.confirmations.records, ...S.allocations.records, ...S.progress.records, ...S.outcomeAllocations, ...outbox];
  const workedOn = new Set(records.map((r) => r.key ?? r.commitmentKey ?? ""));
  const { remove, kept } = removableLines(await d.store.listWorkOrders(org), workedOn);
  await d.store.deleteWorkOrders(org, remove);
  const gone = new Set(remove);
  await d.store.putReview(org, (await d.store.getReview(org)).filter((r) => !gone.has(r.key)));
  return reply({ warning: `Removed ${remove.length} Salesforce gifts.${kept > 0 ? ` ${kept} stay because work has started on them.` : ""}` });
}

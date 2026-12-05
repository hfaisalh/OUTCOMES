/**
 * source-orders.ts
 *
 * What it does: Sources and Source orders (so-*, DECISIONS 531): the list of Sources, raising and changing an order, approving it, and copying it for the next month. On approval the order's lines are made into work orders here, by the same routing an import uses.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts, the pure rules of modules/39-source-orders, the project rules, and saveReleases (proposals.ts).
 * Data flow: the request body and the saved Source orders in; the Source orders saved, any new work orders saved, and the whole picture back with a message.
 *
 * Rules:
 * - Rule: changing Source orders needs the settings or the manager permission; approving needs the manager (approve) permission.
 * - Rule: what pays for a project is read from its saved work orders here, so a request cannot say a project is free when gifts already pay for it.
 * - Rule: a project that answers to no CRM name takes its own name as that name when its first order is approved, so its work orders are found under it.
 * - Rule (sight): Source orders are saved on this organisation only and are sent to nobody else. Their work orders carry no link to an organisation that funds this one.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { projectOfOrder } from "../../08-assignment/assignment.js";
import { crmMatchNames } from "../../06-projects/projects.js";
import { applySourceAction, type SourceFacts } from "../../39-source-orders/actions.js";
import { originsOf, sourceRefusal } from "../../39-source-orders/origin.js";
import { orderOf } from "../../39-source-orders/orders.js";
import { emptySourceOrders, type SourceOrders } from "../../39-source-orders/types.js";
import { json, type HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";
import { saveReleases } from "./proposals.js";

export const sourceOrdersView = (config: OrgConfig): SourceOrders => (config.sourceOrders as SourceOrders | undefined) ?? emptySourceOrders();
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function sourceOrderAction(c: OutCtx): Promise<HttpResponse> {
  const { a, config, b, at, S, fail, save, reply, d, org } = c;
  if (!a.claims.perms.includes(P.settings) && !a.claims.perms.includes(P.approveRelease)) return json(403, { error: "Your account may not change Source orders." });
  const so = sourceOrdersView(config), action = String(b["action"] ?? "");
  // What pays for each project, from the saved work orders. Read only for the requests that need it.
  const needsWork = action === "so-create" || action === "so-edit" || action === "so-approve";
  const workOrders = needsWork ? await d.store.listWorkOrders(org) : [];
  const project = (id: string) => S.giftProjects.find((g) => g.id === id);
  const facts: SourceFacts = {
    projectIds: new Set(S.giftProjects.map((g) => g.id)),
    refusal: (id) => { const g = project(id); return g ? sourceRefusal(g.name, originsOf(workOrders.filter((w) => projectOfOrder(w, S.giftProjects)?.id === g.id))) : ""; },
    projectName: (id) => { const g = project(id); return g ? crmMatchNames(g)[0] ?? g.name : id; },
    currency: config.orgProfile?.currency ?? "",
  };
  // Rule: a project that answers to no name takes its own, once, so the work orders of its first order are found under it.
  let giftProjects = S.giftProjects;
  if (action === "so-approve") {
    const g = project(orderOf(so, String(b["id"] ?? ""))?.projectId ?? "");
    if (g && crmMatchNames(g).length === 0) {
      if (S.giftProjects.some((x) => x.id !== g.id && crmMatchNames(x).some((n) => same(n, g.name)))) return fail(`Another project already answers to the name "${g.name}". Rename one of them first.`);
      giftProjects = S.giftProjects.map((x) => (x.id === g.id ? { ...x, crmName: g.name } : x));
    }
  }
  const r = applySourceAction(so, b, { name: a.claims.name, canApprove: a.claims.perms.includes(P.approveRelease) }, at, facts);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  const made = r.release ? await saveReleases(d, org, config, [r.release]) : 0;
  if (r.release) S.giftProjects = giftProjects;
  await save({ ...config, sourceOrders: r.value, ...(r.release ? { giftProjects: S.giftProjects } : {}) });
  config.sourceOrders = r.value;
  if (r.release) { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "source-orders", key: r.id ?? "", change: "added", record: { note: r.message } }]); } catch (e) { console.error("change log not written", e); } }
  return reply({ sourceOrders: r.value, warning: r.message, ...(r.id ? { sourceOrderId: r.id } : {}), ...(made > 0 ? { released: made } : {}) });
}

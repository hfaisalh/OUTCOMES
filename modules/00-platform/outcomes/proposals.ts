/**
 * proposals.ts
 *
 * What it does: MWF's side of Proposals (prp-*, DECISIONS 414): funders and catalogues, proposals, amendments, payment terms, payments, price requests and close-out. When a request releases a tranche,
 * its lines are made into work orders here, by the same routing an import uses, and saved.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts, the pure rules of modules/29-proposals, and the import's planWorkOrders.
 * Data flow: the request body and the shared state (ctx.S) in; the proposals saved, any new work orders saved, and the whole picture back.
 *
 * Rules:
 * - Rule: changing proposals needs the settings permission; recording the funder's answer, releasing by hand and closing need the manager (approve) permission.
 * - Rule: released lines become work orders through planWorkOrders, so routing to workflows is exactly the import's. A line already made into a work order is never made again (same key).
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { frameworkByItem } from "../../02-project-rules/categories.js";
import { planWorkOrders } from "../../01c-crm-connector/work-orders.js";
import { applyProposalAction } from "../../29-proposals/actions.js";
import { withExtras } from "../../29-proposals/release.js";
import type { Release } from "../../29-proposals/release.js";
import { json, type Deps, type HttpResponse } from "../http.js";
import { setupOf, type OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// Makes released lines into work orders, routed as an import routes them, and saves them. Returns how many were made. Also used by the sandbox sample (sample.ts).
export async function saveReleases(d: Deps, org: string, config: OrgConfig, releases: Pick<Release, "lines" | "extras">[]): Promise<number> {
  if (releases.length === 0) return 0;
  let made = 0;
  const existing = await d.store.listWorkOrders(org);
  const options = { categoryByItem: config.itemMap, frameworkByItem: frameworkByItem(setupOf(config)), usesFrameworks: config.usesFrameworks };
  for (const rel of releases) {
    const created = withExtras(planWorkOrders(rel.lines, existing, options).created, rel.extras);
    if (created.length > 0) { await d.store.saveWorkOrders(org, created); existing.push(...created); made += created.length; }
  }
  return made;
}

export async function proposalAction(c: OutCtx): Promise<HttpResponse> {
  const { a, config, b, at, S, fail, save, reply, d, org } = c;
  if (!a.claims.perms.includes(P.settings) && !a.claims.perms.includes(P.approveRelease)) return json(403, { error: "Your account may not change proposals." });
  const partnerName = (id: string): string => S.projects.find((p) => p.id === id)?.name ?? id;
  const r = applyProposalAction(S.proposals, b, { side: "org", name: a.claims.name, canApprove: a.claims.perms.includes(P.approveRelease) }, at, partnerName);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  // Released lines become work orders, routed as an import routes them.
  const made = await saveReleases(d, org, config, r.releases);
  S.proposals = r.value;
  await save({ ...config, proposals: S.proposals });
  return reply({ warning: r.message, ...(r.id ? { proposalId: r.id } : {}), ...(made > 0 ? { released: made } : {}) });
}

/**
 * projects.ts
 *
 * What it does: Projects (DECISIONS 65): the structure each project defines, and the beneficiaries in it. This is the handler for every action no other file claims. Answers: every action no other file claims.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { applyProjectAction } from "../../06-projects/projects.js";
import { heldInCluster } from "../../07-beneficiaries/enrolments.js";
import { acceptPlace, upsertPlace } from "../../14-locations/locations.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- projectAction ---
export async function projectAction(c: OutCtx): Promise<HttpResponse | void> {
  const { config, b, fw, at, S, fail, settlePoolNow } = c;
  // Projects (DECISIONS 65): the structure each project defines, and the beneficiaries in it.
  const r = applyProjectAction({ projects: S.projects, nodes: S.nodes, outcomes: S.outcomes, partnerTypes: S.partnerTypes, partnerFields: S.partnerFields, giftProjects: S.giftProjects }, fw, b, at.slice(0, 10), new Set(S.outcomeAllocations.map((x) => x.outcomeId)), (gpId, clusterId) => heldInCluster(S.enrolments, gpId, clusterId));
  if (!r) return fail("That request is not understood.");
  if (r.error) return fail(r.error);
  ({ projects: S.projects, nodes: S.nodes, outcomes: S.outcomes, partnerTypes: S.partnerTypes, partnerFields: S.partnerFields, giftProjects: S.giftProjects } = r.state);
  if (r.warning) S.extra = { warning: r.warning };
  // Rule (DECISIONS 277): a place chosen for a cluster is kept in the organisation's list, once.
  const chosen = acceptPlace(b["location"]);
  if (chosen && chosen.id === b["locationId"]) config.locations = upsertPlace(config.locations ?? [], chosen);
  const pooled = await settlePoolNow(); // a bigger capacity, a new cluster or "Enrol automatically" may have opened room
  if (pooled) S.extra = { ...S.extra, warning: [S.extra["warning"], pooled].filter((x) => x).join(" ") };
}

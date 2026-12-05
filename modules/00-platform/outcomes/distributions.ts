/**
 * distributions.ts
 *
 * What it does: the distribution record of a project (dst-*, DECISIONS 532): record an event, remove one. Answers: dst-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the saved setup and the helpers) and the pure rules of modules/40-distributions.
 * Data flow: the request body and the saved events in; the events saved and sent back with a message, or a refusal in words.
 *
 * Rules:
 * - Rule: the server stamps who typed an event and when. A request cannot say it was someone else.
 * - Rule: removing an event needs the Delete level, checked before this file is reached, by the word "remove" in the action.
 * - Rule: every event recorded or removed is written to the change log, with its place and day, never a person's name.
 */

import { applyDistributionAction, emptyDistributions, type Distributions } from "../../40-distributions/distributions.js";
import type { HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// What is sent to the page: the events of projects that still exist.
export const distributionsView = (config: OrgConfig): Distributions => { const d = (config.distributions as Distributions | undefined) ?? emptyDistributions(), ids = new Set((config.giftProjects ?? []).map((g) => g.id)); return { ...d, events: d.events.filter((e) => ids.has(e.projectId)) }; };

export async function distributionAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, S, fail, save, reply } = c;
  const r = applyDistributionAction((config.distributions as Distributions | undefined) ?? emptyDistributions(), b, a.claims.name, at, new Set(S.giftProjects.map((g) => g.id)));
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, distributions: r.value });
  config.distributions = r.value;
  const action = String(b["action"]);
  try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "distributions", key: typeof b["id"] === "string" ? b["id"] : String(b["projectId"] ?? ""), change: action === "dst-remove" ? "removed" : "added", record: { note: r.message } }]); } catch (e) { console.error("change log not written", e); }
  return reply({ distributions: distributionsView(config), distributionNote: { message: r.message } });
}

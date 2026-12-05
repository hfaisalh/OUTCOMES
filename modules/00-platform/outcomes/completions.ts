/**
 * completions.ts
 *
 * What it does: keeps the actual cost of a project for its completion report (pcr-save, DECISIONS 532).
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rule saveCompletion (modules/41-project-reports/completion-report.ts).
 * Data flow: the project, the figure, its currency and a note in; the figures saved and sent back with a message, or a refusal in words.
 *
 * Rules:
 * - Rule: the server stamps who gave the figure and when.
 * - Rule (DECISIONS 457): the actual cost is a partner cost, so a person whose role does not show costs is not sent it and cannot change it.
 * - Rule: the figure is written to the change log.
 */

import { canSeeCosts } from "../../30-privileges/costs.js";
import { saveCompletion, type Completions } from "../../41-project-reports/completion-report.js";
import { json, type HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// What is sent to the page: the figures of projects that still exist, and none at all to a person who may not see costs.
export const completionsView = (config: OrgConfig, perms: string[]): Completions => { const ids = new Set((config.giftProjects ?? []).map((g) => g.id)); return canSeeCosts(perms) ? Object.fromEntries(Object.entries((config.completions as Completions | undefined) ?? {}).filter(([id]) => ids.has(id))) : {}; };

export async function completionAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, S, fail, save, reply } = c;
  if (!canSeeCosts(a.claims.perms)) return json(403, { error: "Your role does not show partner costs, so it cannot give an actual cost. Ask your administrator." });
  const r = saveCompletion((config.completions as Completions | undefined) ?? {}, b, a.claims.name, at, new Set(S.giftProjects.map((g) => g.id)));
  if ("error" in r) return fail(r.error);
  await save({ ...config, completions: r.value });
  config.completions = r.value;
  try { await d.store.addChanges(org, [{ at, by: a.claims.name, action: "pcr-save", section: "completions", key: String(b["projectId"] ?? ""), change: "added", record: { note: r.message } }]); } catch (e) { console.error("change log not written", e); }
  return reply({ completions: completionsView(config, a.claims.perms), completionNote: { message: r.message } });
}

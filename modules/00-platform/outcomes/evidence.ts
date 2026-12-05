/**
 * evidence.ts
 *
 * What it does: marks one thing of a project's evidence checklist as in, owed or not needed (evd-set, DECISIONS 534).
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts and the pure rule setEvidence (modules/42-evidence/evidence.ts).
 * Data flow: the project, the thing and its state in; the marks saved and sent back, or a refusal in words.
 *
 * Rules:
 * - Rule: the server stamps who made a mark and when.
 */

import { setEvidence, type Evidence } from "../../42-evidence/evidence.js";
import type { HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// What is sent to the page: the marks of projects that still exist.
export const evidenceView = (config: OrgConfig): Evidence => { const ids = new Set((config.giftProjects ?? []).map((g) => g.id)); return Object.fromEntries(Object.entries((config.evidence as Evidence | undefined) ?? {}).filter(([id]) => ids.has(id))); };

export async function evidenceAction(c: OutCtx): Promise<HttpResponse> {
  const { config, b, at, a, S, fail, save, reply } = c;
  const r = setEvidence((config.evidence as Evidence | undefined) ?? {}, b, a.claims.name, at, new Set(S.giftProjects.map((g) => g.id)));
  if ("error" in r) return fail(r.error);
  await save({ ...config, evidence: r.value });
  config.evidence = r.value;
  return reply({ evidence: evidenceView(config) });
}

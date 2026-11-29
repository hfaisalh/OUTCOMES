/**
 * history.ts
 *
 * What it does: the server's read of the change log for the timeline (DECISIONS 353): GET /api/outcomes?history=["key", ...]. It gives the logged changes of those keys only, cut down to a short list of facts, so a person can see who took each step of a gift, a beneficiary or an outcome.
 * Who calls it: outcomes-handler.ts, for a read that carries a history parameter. Depends on: the store's listChanges, the summaries in modules/24-timeline/summary.ts and the HTTP helpers.
 * Data flow: the keys in the query in; the summaries of their logged changes, newest first, out. Nothing else is read or sent.
 *
 * Rules:
 * - Rule: the same permission as any read of the outcomes (to view work orders). A partner never gets here: a partner's sign-in is answered by the partner handler before this.
 * - Rule: only the keys asked for are read, at most MAX_KEYS of them, each at most 120 characters, and the answer holds at most 300 changes. The whole log is never given.
 * - Rule: a change leaves as a summary (summary.ts), never as the logged record, so a beneficiary's details and a message's words never travel through here.
 */

import { summariseChange } from "../../24-timeline/summary.js";
import { MAX_KEYS } from "../../24-timeline/scopes.js";
import type { ChangeSummary } from "../../24-timeline/types.js";
import { json, type Deps, type HttpResponse } from "../http.js";

const MAX_CHANGES = 300;

export async function historyRead(d: Deps, org: string, raw: string): Promise<HttpResponse> {
  let keys: unknown;
  try { keys = JSON.parse(raw); } catch { return json(400, { error: "That request is not understood." }); }
  if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_KEYS || keys.some((k) => typeof k !== "string" || k === "" || k.length > 120)) return json(400, { error: "That request is not understood." });
  const found = await Promise.all((keys as string[]).map((k) => d.store.listChanges(org, 100, k)));
  const changes = found.flat().map(summariseChange).filter((c): c is ChangeSummary => c !== null).sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_CHANGES);
  return json(200, { changes });
}

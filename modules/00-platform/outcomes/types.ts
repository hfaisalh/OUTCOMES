/**
 * types.ts
 *
 * What it does: Outcome types (ot-*) and the starter types linked to the workflows that exist. Answers: ot-starters and ot-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { linkStarterTypes } from "../../02-project-rules/workflows.js";
import { applyOutcomeTypeAction } from "../../05-outcomes/outcome-types.js";
import { withPrefixes } from "../../05-outcomes/refs.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- outcomeTypeStarters ---
// Outcome types (DECISIONS 103): the same pure rule the demo uses. A type that outcomes already use cannot be removed.
// The outcome types the starting workflows need, linked to those workflows that exist (DECISIONS 130).
export async function outcomeTypeStarters(c: OutCtx): Promise<HttpResponse> {
  const { config, fw, S, save, reply } = c;
  S.outcomeTypes = withPrefixes(linkStarterTypes(S.outcomeTypes, fw.map((f) => f.id)));
  await save({ ...config, outcomeTypes: S.outcomeTypes });
  return reply();
}

// --- outcomeTypeAction ---
export async function outcomeTypeAction(c: OutCtx): Promise<HttpResponse> {
  const { config, b, fw, S, fail, save, reply } = c;
  const used = [...new Set(S.outcomes.map((o) => o.outcomeTypeId ?? "").filter((x) => x !== ""))];
  const r = applyOutcomeTypeAction(S.outcomeTypes, fw.map((f) => f.id), used, b);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.outcomeTypes = r.types;
  await save({ ...config, outcomeTypes: S.outcomeTypes });
  return reply();
}

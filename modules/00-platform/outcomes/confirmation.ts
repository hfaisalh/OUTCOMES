/**
 * confirmation.ts
 *
 * What it does: Confirmation (cnf-*): a person answers for the partner. Answers: cnf-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { applyConfirmationAction } from "../../11-confirmation/confirmation.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- confirmationAction ---
// Confirmation (DECISIONS 231): a person answers for the partner, confirming or rejecting an assigned gift. The same pure rule the demo uses.
export async function confirmationAction(c: OutCtx): Promise<HttpResponse> {
  const { a, config, b, at, S, fail, save, reply } = c;
  const r = applyConfirmationAction(S.confirmations, S.assignments.records, b, a.claims.name, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.confirmations = r.value;
  await save({ ...config, confirmations: S.confirmations });
  return reply({ ...(r.message ? { warning: r.message } : {}) });
}

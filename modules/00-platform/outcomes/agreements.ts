/**
 * agreements.ts
 *
 * What it does: MWF's side of the agreements library (agr-*). Answers: agr-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { addMessages, agreementMessage } from "../../18-automation/messages.js";
import { applyAgreementAction } from "../../19-agreements/actions.js";
import { json, type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- agreementAction ---
// Agreements (DECISIONS 343): MWF makes, corrects, sends and takes back an agreement. Making and correcting needs the settings permission; approving it for MWF needs the manager permission. The partner answers on its own screen.
export async function agreementAction(c: OutCtx): Promise<HttpResponse> {
  const { a, config, b, at, S, fail, save, reply } = c;
  const sending = b["action"] === "agr-send";
  if (!a.claims.perms.includes(sending ? P.approveRelease : P.settings)) return json(403, { error: sending ? "Only a manager can approve an agreement for the organisation." : "Your account may not change agreements." });
  const r = applyAgreementAction(S.agreements, b, { side: "org", name: a.claims.name }, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.agreements = r.value;
  // Rule (DECISIONS 343): a partner is told when an agreement is waiting for it.
  const sent = b["action"] === "agr-send" ? S.agreements.records.find((x) => x.id === b["id"]) : undefined;
  const told = sent ? addMessages(config.partnerMessages ?? [], [agreementMessage(sent.partnerId, sent.id, sent.from, at)]).value : (config.partnerMessages ?? []);
  await save({ ...config, agreements: S.agreements, partnerMessages: told });
  return reply({ warning: r.message, ...(r.id ? { agreementId: r.id } : {}) });
}

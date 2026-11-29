/**
 * release.ts
 *
 * What it does: A manager's decision on a release after missed payments (rel-approve, rel-wait). Answers: rel-approve and rel-wait.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { approveRelease, keepWaiting, pendingReleases } from "../../09-allocation/missed-payment.js";
import { addMessages, releasedMessage } from "../../18-automation/messages.js";
import { json, type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- releaseDecision ---
// Release after missed payments (DECISIONS 74, 339): a manager approves releasing a place, or keeps waiting a number of days. The server checks the permission and that the release is really due, and records who chose and when.
export async function releaseDecision(c: OutCtx): Promise<HttpResponse> {
  const { a, config, b, str, at, S, behind, todayStr, fail, save, reply } = c;
  if (!a.claims.perms.includes(P.approveRelease)) return json(403, { error: "Only a manager can decide on releasing a sponsorship." });
  const key = str("key");
  if (b["action"] === "rel-wait") {
    if (!pendingReleases(S.allocations.records, behind, S.graceDays, S.releaseHolds, todayStr).some((x) => x.key === key)) return fail("That release is not waiting for an answer.");
    const w = keepWaiting(S.releaseHolds, key, b["days"], todayStr, a.claims.name, at);
    if ("error" in w) return fail(w.error);
    S.releaseHolds = w.value;
    await save({ ...config, releaseHolds: S.releaseHolds });
    return reply();
  }
  const r = approveRelease(S.allocations, behind, S.graceDays, key, todayStr);
  if ("error" in r) return fail(r.error);
  const freed = S.allocations.records.find((x) => x.key === key && x.kind === "beneficiary" && x.to === undefined);
  const enr = S.enrolments.records.find((e) => e.id === freed?.enrolmentId);
  const who = S.beneficiaries.records.find((x) => x.id === enr?.beneficiaryId)?.name ?? "The beneficiary";
  const partnerId = S.assignments.records.find((x) => x.key === key)?.partnerId;
  S.allocations = r.value;
  S.releaseHolds = S.releaseHolds.filter((h) => h.key !== key);
  const log = [...(config.releaseLog ?? []), { commitmentKey: key, outcomeId: freed?.enrolmentId ?? "", by: a.claims.name, at, daysOverdue: behind[key] ?? 0 }].slice(-2000);
  const told = partnerId ? addMessages(config.partnerMessages ?? [], [releasedMessage(partnerId, who, key, at)]).value : (config.partnerMessages ?? []);
  await save({ ...config, allocations: S.allocations, releaseHolds: S.releaseHolds, releaseLog: log, partnerMessages: told });
  return reply({ releaseLog: log.slice(-50) });
}

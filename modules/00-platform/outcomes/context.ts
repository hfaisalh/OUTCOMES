/**
 * context.ts
 *
 * What it does: everything an outcomes action is given: the request, who is signed in, the saved configuration, the shared state (S) and the helpers every action uses (save, reply, fail, the commitments, the two settle rules).
 * Who calls it: outcomes-handler.ts builds one OutCtx for each change, and every action file in this folder receives it. Depends on: state.ts, http.ts, store.ts and the change log.
 * Data flow: the request in, one OutCtx out. An action reads and changes ctx.S and answers with ctx.reply or ctx.fail, or returns nothing to carry on to the common save in outcomes-handler.ts.
 *
 * Rules:
 * - Rule (DECISIONS 235): every save is also written to the change log, with who and which request.
 * - Rule (DECISIONS 231, 246): after a change, the partners holding a parked outcome are confirmed for, and the waiting list is enrolled while there is room.
 */

import { allocatable } from "../../04b-commitments/commitments.js";
import { perPeriodRule } from "../../05-outcomes/outcomes.js";
import { confirmOnBehalf } from "../../11-confirmation/confirmation.js";
import { itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { poolMessage, settlePool } from "../../07-beneficiaries/waiting.js";
import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { changesBetween } from "../change-log.js";
import { json, type Deps, type HttpRequest, type HttpResponse } from "../http.js";
import { setupOf, type OrgConfig } from "../store.js";
import type { Claims } from "../launch-token.js";
import type { State } from "./state.js";

// --- The shape every action receives ---
export interface OutCtx {
  req: HttpRequest;
  d: Deps;
  org: string;
  a: { claims: Claims };
  config: OrgConfig;
  b: Record<string, unknown>; // the request body
  str: (k: string) => string; // a text field of the body, or ""
  fw: ReturnType<typeof setupOf>["frameworks"];
  at: string; // now, as an ISO time
  S: State;
  behind: Record<string, number>;
  todayStr: string;
  fail: (error: string) => HttpResponse;
  save: (next: OrgConfig) => Promise<void>;
  reply: (over?: Record<string, unknown>) => HttpResponse;
  commitments: () => Promise<ReturnType<typeof allocatable>>;
  settleConfirmations: () => void;
  settlePoolNow: () => Promise<string>;
}
// An action answers, or returns nothing to carry on to the common save.
export type Action = (c: OutCtx) => Promise<HttpResponse | void>;

// --- Building the context of one change ---
export function writeContext(base: Pick<OutCtx, "req" | "d" | "org" | "a" | "config" | "S" | "behind" | "todayStr" | "reply">): OutCtx {
  const { req, d, org, a, config, S } = base;
  const b = (req.body ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
  const fw = setupOf(config).frameworks;
  const commitments = () => d.store.listWorkOrders(org).then((w) => allocatable(w, perPeriodRule(fw), new Date(d.nowMs()).toISOString().slice(0, 10)));
  const at = new Date(d.nowMs()).toISOString();
  const fail = (error: string) => json(400, { error });
  // Rule (DECISIONS 235): every save is also written to the change log, with who and which request. A log that cannot be written is reported to the server log but never undoes the save, because the person's change is already kept.
  const save = async (next: OrgConfig): Promise<void> => {
    await d.store.putConfig(org, next);
    try {
      await d.store.addChanges(org, changesBetween(config, next, a.claims.name, str("action"), at));
    } catch (e) {
      console.error("change log not written", e);
    }
  };
  // Rule (DECISIONS 231): a partner holding a parked outcome ready for the gift's benefit is confirmed for. Run after anything that changes assignments or stock.
  const settleConfirmations = (): void => { S.confirmations = confirmOnBehalf(S.confirmations, S.assignments.records, S.allocations.stock ?? [], S.allocations.records, at).value; };

  // Rule (DECISIONS 246): after any change to the register, enrolments or a project, admission is decided for complete records and the waiting list is enrolled while there is room. Returns the line to show, or "".
  const settlePoolNow = async (): Promise<string> => {
    const names = new Map((await d.store.listWorkOrders(org)).map((w) => [w.itemId, w.itemName]));
    const r = settlePool({ giftProjects: S.giftProjects, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, names.get(itemId) ?? ""), today: at.slice(0, 10) }, S.beneficiaries, S.enrolments);
    S.poolTouched = S.poolTouched || r.register !== S.beneficiaries || r.enrolments !== S.enrolments;
    S.beneficiaries = r.register; S.enrolments = r.enrolments;
    return poolMessage(r);
  };
  return { ...base, b, str, fw, at, fail, save, commitments, settleConfirmations, settlePoolNow };
}

/**
 * settings.ts
 *
 * What it does: Organisation settings: whether an outcome needs a reference, the renewal days, the grace days and the payment reading numbers. Answers: set-require-ref, set-renewal, set-grace and set-pay-rule.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { setPayRule } from "../../04b-commitments/pay-rules.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- setRequireRef ---
export async function setRequireRef(c: OutCtx): Promise<HttpResponse | void> {
  const { b, S } = c;
  S.requireRef = b["on"] === true;
}

// --- setRenewal ---
export async function setRenewal(c: OutCtx): Promise<HttpResponse | void> {
  const { b, S, fail } = c;
  const n = Number(b["days"]);
  if (!Number.isInteger(n) || n < 0 || n > 365) return fail("The renewal period is a whole number of days, from 0 to 365.");
  S.renewalDays = n;
}

// --- setGrace ---
export async function setGrace(c: OutCtx): Promise<HttpResponse | void> {
  const { b, S, fail } = c;
  const n = Number(b["days"]);
  if (!Number.isInteger(n) || n < 0 || n > 90) return fail("The grace period is a whole number of days, from 0 to 90.");
  S.graceDays = n;
}

// --- setPayRule (DECISIONS 395) ---
export async function setPayRuleAction(c: OutCtx): Promise<HttpResponse | void> {
  const { b, S, fail } = c;
  const r = setPayRule(S.payRules, String(b["key"] ?? ""), b["value"]);
  if ("error" in r) return fail(r.error);
  S.payRules = r.value;
}

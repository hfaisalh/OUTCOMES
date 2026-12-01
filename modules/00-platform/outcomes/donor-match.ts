/**
 * donor-match.ts
 *
 * What it does: saves the possible same donors found on the upload screen, and a person's answers: donor-matches-save and donor-answer (DECISIONS 403).
 * Who calls it: the action table (table.ts), through outcomes-handler.ts; the import handler calls joinImported. Depends on: context.ts and the pure rules in modules/28-salesforce-import/donor-join.ts.
 * Data flow: suggestions or an answer in; the saved suggestions and the moved Salesforce work orders out.
 * Rule: it needs permission to change settings, the same as uploading.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { payRulesOf } from "../../04b-commitments/pay-rules.js";
import { answerDonors, autoJoin, joinDonors, mergeMatches, type DonorAnswer, type DonorPair } from "../../28-salesforce-import/donor-join.js";
import type { DonorMatch, NameMatch } from "../../28-salesforce-import/donor-match.js";
import type { HttpResponse } from "../http.js";
import type { Store } from "../store.js";
import type { OutCtx } from "./context.js";

export const MAX_MATCHES = 3000;
const NAMES: NameMatch[] = ["same", "part", "different", "unknown"];
const text = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const count = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, 100000) : 0);

// Rule: only the fields listed are kept, and only for a donor number that has saved Salesforce gifts, so a request cannot store anything else.
export function readMatches(raw: unknown, known: Set<string>): DonorMatch[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_MATCHES).flatMap((x) => {
    const m = (x ?? {}) as Record<string, unknown>;
    const donorNo = text(m["donorNo"], 24), crmId = text(m["crmId"], 40), name = NAMES.find((n) => n === m["name"]);
    if (!known.has(donorNo) || crmId === "" || !name) return [];
    const seen = Object.fromEntries((["email", "phone", "postcode"] as const).flatMap((k) => (m[k] === "same" || m[k] === "different" ? [[k, m[k]]] : []))); // verdicts only, never the detail
    return [{ ...seen, donorNo, crmId, name, sfName: text(m["sfName"], 120), crmName: text(m["crmName"], 120), orders: count(m["orders"]), oldOrders: count(m["oldOrders"]), others: count(m["others"]) }];
  });
}

export async function donorMatchesSave(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, b, save, fail, reply } = c;
  if (!a.claims.perms.includes(P.settings)) return fail("Only someone who may change settings can do this.");
  const known = new Set((await d.store.listWorkOrders(org)).filter((w) => w.source === "salesforce" && w.supporterId.startsWith("SF-")).map((w) => w.supporterId.slice(3)));
  const found = readMatches(b["matches"], known);
  const merged = mergeMatches(config.donorMatches ?? [], found);
  // Rule (DECISIONS 405): clear matches are joined straight away while the setting is on.
  const auto = payRulesOf(config.payRules).autoDonors ? autoJoin(merged, await d.store.listWorkOrders(org), c.at) : { matches: merged, changed: [], joined: 0 };
  await d.store.saveWorkOrders(org, auto.changed);
  await save({ ...config, donorMatches: auto.matches });
  const open = auto.matches.filter((m) => !m.answer).length;
  return reply({ warning: `${auto.joined} clear match${auto.joined === 1 ? "" : "es"} joined. ${open} need${open === 1 ? "s" : ""} your answer.` });
}

export async function donorAnswerAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, b, at, save, fail, reply } = c;
  if (!a.claims.perms.includes(P.settings)) return fail("Only someone who may change settings can do this.");
  const answer = (["same", "different", "undo"] as DonorAnswer[]).find((x) => x === b["answer"]);
  const pairs = (Array.isArray(b["pairs"]) ? b["pairs"] : []).filter((p): p is DonorPair => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "string" && x !== "" && x.length <= 40)).slice(0, MAX_MATCHES);
  if (!answer || pairs.length === 0) return fail("There is nothing to answer.");
  const r = answerDonors(config.donorMatches ?? [], await d.store.listWorkOrders(org), pairs, answer, at);
  if (r.done === 0) return fail("Those questions have already changed. Refresh the page.");
  await d.store.saveWorkOrders(org, r.changed);
  await save({ ...config, donorMatches: r.matches });
  const gifts = `${r.changed.length} gift${r.changed.length === 1 ? "" : "s"}`;
  return reply({ warning: answer === "same" ? `Joined: ${gifts} now sit with the CRM donor.` : answer === "undo" ? `Undone: ${gifts} moved back.` : "Noted: they stay two donors." });
}

// Rule: gifts uploaded after a donor was confirmed join that donor straight away.
export async function joinImported(store: Store, org: string, matches: DonorMatch[] | undefined): Promise<void> {
  if (!matches?.some((m) => m.answer === "same")) return;
  await store.saveWorkOrders(org, joinDonors(await store.listWorkOrders(org), matches));
}

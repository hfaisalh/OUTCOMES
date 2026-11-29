/**
 * records.ts
 *
 * What it does: Outcomes and the commitments allocated to them (the older outcomes list): add, active, remove, auto, move, allocate-in-*, legacy, approve-release and release. These change the state and carry on to the common save. Answers: add, active, remove-many, remove, auto, move, allocate-in-node, allocate-in-partner, adopt-legacy, clear-legacy, approve-release and release.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { PERMISSIONS as P } from "../../../app/menu.js";
import { addOutcomes, autoAllocate, moveAllocation, releaseAllocation, releaseApprovals, removeOutcome, removeUnused, setActive } from "../../05-outcomes/outcomes.js";
import { adoptLegacy, allocOptions, allocateInNode, allocateInPartner, clearLegacy } from "../../06-projects/projects.js";
import { json, type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// Rule: a large organisation is still bounded, so one request cannot fill the store.
export const MAX_OUTCOMES = 5000;

// --- addOutcome ---
export async function addOutcome(c: OutCtx): Promise<HttpResponse | void> {
  const { b, str, fw, S, fail } = c;
  if (!fw.some((f) => f.id === str("frameworkId"))) return fail("Choose a framework for the outcome.");
  const r = addOutcomes(S.outcomes, { name: str("name").slice(0, 100), count: Number(b["count"] ?? 1), type: str("type").slice(0, 60), cohort: str("cohort").slice(0, 100), frameworkId: str("frameworkId") });
  if (r.error) return fail(r.error);
  if (r.value.length > MAX_OUTCOMES) return fail(`There can be at most ${MAX_OUTCOMES} outcomes.`);
  S.outcomes = r.value;
}

// --- activeAction ---
export async function activeAction(c: OutCtx): Promise<HttpResponse | void> {
  const { b, str, S, fail } = c;
  if (!S.outcomes.some((o) => o.id === str("id")) || typeof b["active"] !== "boolean") return fail("That outcome was not found.");
  S.outcomes = setActive(S.outcomes, str("id"), b["active"]);
}

// --- removeMany ---
export async function removeMany(c: OutCtx): Promise<HttpResponse | void> {
  const { b, S, fail } = c;
  const ids = Array.isArray(b["ids"]) ? (b["ids"] as unknown[]).filter((x): x is string => typeof x === "string").slice(0, MAX_OUTCOMES) : [];
  if (ids.length === 0) return fail("Nothing to remove.");
  const r = removeUnused(S.outcomes, S.outcomeAllocations, ids);
  S.outcomes = r.value;
  S.extra = { removed: r.removed, kept: r.kept };
}

// --- removeOne ---
export async function removeOne(c: OutCtx): Promise<HttpResponse | void> {
  const { str, S, fail } = c;
  const r = removeOutcome(S.outcomes, S.outcomeAllocations, str("id"));
  if (r.error) return fail(r.error);
  S.outcomes = r.value;
}

// --- autoAllocateAction ---
export async function autoAllocateAction(c: OutCtx): Promise<HttpResponse | void> {
  const { fw, at, S, commitments } = c;
  const r = autoAllocate(await commitments(), S.outcomes, fw, S.outcomeAllocations, at, allocOptions(S.projects, S.graceDays, at.slice(0, 10), S.requireRef, S.giftProjects));
  S.outcomeAllocations = r.outcomeAllocations;
  S.extra = { allocated: r.allocated, released: r.released, unallocated: r.unallocated };
}

// --- moveOne ---
export async function moveOne(c: OutCtx): Promise<HttpResponse | void> {
  const { str, fw, at, S, fail, commitments } = c;
  const r = moveAllocation(S.outcomeAllocations, await commitments(), S.outcomes, fw, str("commitmentKey"), str("outcomeId"), at, allocOptions(S.projects, S.graceDays, at.slice(0, 10), S.requireRef, S.giftProjects).policy);
  if (r.error) return fail(r.error);
  S.outcomeAllocations = r.value;
}

// --- allocateInNodeAction ---
export async function allocateInNodeAction(c: OutCtx): Promise<HttpResponse | void> {
  const { str, fw, at, S, fail, commitments } = c;
  const r = allocateInNode(S.outcomeAllocations, await commitments(), S.outcomes, S.nodes, fw, str("commitmentKey"), str("nodeId"), at, allocOptions(S.projects, S.graceDays, at.slice(0, 10), S.requireRef, S.giftProjects).policy);
  if (r.error) return fail(r.error);
  S.outcomeAllocations = r.value;
}

// --- allocateInPartnerAction ---
export async function allocateInPartnerAction(c: OutCtx): Promise<HttpResponse | void> {
  const { str, fw, at, S, fail, commitments } = c;
  const r = allocateInPartner(S.outcomeAllocations, await commitments(), S.outcomes, S.projects, fw, str("commitmentKey"), str("projectId"), at, allocOptions(S.projects, S.graceDays, at.slice(0, 10), S.requireRef, S.giftProjects).policy);
  if (r.error) return fail(r.error);
  S.outcomeAllocations = r.value;
}

// --- adoptLegacyAction ---
export async function adoptLegacyAction(c: OutCtx): Promise<HttpResponse | void> {
  const { str, S, fail } = c;
  const r = adoptLegacy(S.outcomes, S.projects, str("projectId"));
  if (r.error) return fail(r.error);
  S.outcomes = r.value;
  S.extra = { moved: r.moved };
}

// --- clearLegacyAction ---
export async function clearLegacyAction(c: OutCtx): Promise<HttpResponse | void> {
  const { S } = c;
  const r = clearLegacy(S.outcomes, S.outcomeAllocations);
  S.outcomes = r.outcomes;
  S.outcomeAllocations = r.outcomeAllocations;
  S.extra = { removed: r.removed, released: r.released };
}

// --- approveRelease ---
// Rule (DECISIONS 74): a place is released only when a manager approves it, and only if it is really due. The server checks, and keeps a record of who approved.
export async function approveRelease(c: OutCtx): Promise<HttpResponse | void> {
  const { a, str, fw, at, S, fail, commitments } = c;
  if (!a.claims.perms.includes(P.approveRelease)) return json(403, { error: "Only a manager can approve releasing a sponsorship." });
  const policy = allocOptions(S.projects, S.graceDays, at.slice(0, 10), S.requireRef, S.giftProjects).policy;
  const due = releaseApprovals(S.outcomeAllocations, await commitments(), fw, policy).find((x) => x.commitmentKey === str("commitmentKey"));
  if (!due) return fail("That release is not due.");
  S.outcomeAllocations = releaseAllocation(S.outcomeAllocations, due.commitmentKey);
  S.releaseLog = [...S.releaseLog, { commitmentKey: due.commitmentKey, outcomeId: due.outcomeId, by: a.claims.name, at, daysOverdue: due.daysOverdue }].slice(-2000);
}

// --- releaseOne ---
export async function releaseOne(c: OutCtx): Promise<HttpResponse | void> {
  const { str, S } = c;
  S.outcomeAllocations = releaseAllocation(S.outcomeAllocations, str("commitmentKey"));
}

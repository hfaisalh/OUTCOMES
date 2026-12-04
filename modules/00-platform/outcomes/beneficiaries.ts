/**
 * beneficiaries.ts
 *
 * What it does: The Beneficiary register and enrolments: ben-*, enr-*, erasing one beneficiary and giving a typed area a checked place. Answers: ben-erase, ben-area, ben-* and enr-*.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers) and the pure rules of the module it hands requests to.
 * Data flow: the request body and the shared state (ctx.S) in, a response or a changed state out.
 */

import { type SavedFeatures } from "../../02-project-rules/kind-features.js";
import { applyBeneficiaryAction } from "../../07-beneficiaries/beneficiaries.js";
import { applyEnrolmentAction, heldByBeneficiary, itemRulesOf } from "../../07-beneficiaries/enrolments.js";
import { applyErasure } from "../../07-beneficiaries/erasure.js";
import { openKept } from "../../07-beneficiaries/kept.js";
import { resolveArea } from "../../14-locations/areas.js";
import { acceptPlace, upsertPlace } from "../../14-locations/locations.js";
import { type HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- beneficiaryErase ---
// Erasing one beneficiary for good (DECISIONS 240): the record, the enrolments and the places they held, and what the change log says about them.
export async function beneficiaryErase(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, str, S, fail, save, reply } = c;
  const r = applyErasure(S.beneficiaries, S.enrolments, S.allocations, b);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  await save({ ...config, beneficiaries: r.register, enrolments: r.enrolments, allocations: r.allocations });
  await d.store.redactChanges(org, str("id"), r.enrolmentIds); // not in the try of save: a log that still holds the child's data must be reported
  S.beneficiaries = r.register; S.enrolments = r.enrolments; S.allocations = r.allocations;
  return reply({ warning: r.message });
}

// --- benArea ---
// Rule (DECISIONS 275): one typed area is given a checked place for everyone who typed it.
export async function benArea(c: OutCtx): Promise<HttpResponse> {
  const { config, b, S, fail, save, reply } = c;
  const place = acceptPlace(b["location"]);
  if (!place || typeof b["area"] !== "string") return fail("Choose a place from the list.");
  const r = resolveArea(S.beneficiaries, b["area"], place);
  S.beneficiaries = r.register;
  await save({ ...config, beneficiaries: S.beneficiaries, locations: upsertPlace(config.locations ?? [], place) });
  config.locations = upsertPlace(config.locations ?? [], place);
  return reply({ warning: `${r.changed} ${r.changed === 1 ? "record now has" : "records now have"} the place ${place.name}.` });
}

// --- beneficiaryAction ---
// The Beneficiary register (DECISIONS 163) and enrolments (DECISIONS 167): the same pure rules the demo uses. A beneficiary that is enrolled cannot be removed.
export async function beneficiaryAction(c: OutCtx): Promise<HttpResponse> {
  const { config, b, at, S, fail, save, reply, settlePoolNow } = c;
  // Rule (DECISIONS 508): opening a removed record gives it to this one request only, and writes who opened it and why on the record.
  if (b["action"] === "ben-remove-open") {
    const o = openKept(S.beneficiaries, c.str("id"), c.a.claims.name, b["reason"], at);
    if ("error" in o) return fail(o.error);
    S.beneficiaries = o.value;
    await save({ ...config, beneficiaries: S.beneficiaries });
    return reply({ keptOpened: o.kept });
  }
  const r = applyBeneficiaryAction(S.beneficiaries, b, (id) => heldByBeneficiary(S.enrolments, id), at.slice(0, 10), { name: c.a.claims.name, at, partnerName: (id) => S.projects.find((p) => p.id === id)?.name ?? "the partner" });
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.beneficiaries = r.value;
  const pooled = await settlePoolNow();
  // Rule (DECISIONS 274): a place chosen from the search is kept in the organisation's list, once.
  const place = acceptPlace(b["location"]);
  const keep = place && place.id === b["locationId"] ? { locations: upsertPlace(config.locations ?? [], place) } : {};
  await save({ ...config, beneficiaries: S.beneficiaries, enrolments: S.enrolments, ...keep });
  Object.assign(config, keep);
  const say = [r.message, pooled].filter((x) => x).join(" ");
  return reply(say ? { warning: say } : {});
}

// --- enrolmentAction ---
export async function enrolmentAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, S, fail, save, reply, settlePoolNow } = c;
  const names = new Map((await d.store.listWorkOrders(org)).map((w) => [w.itemId, w.itemName]));
  const r = applyEnrolmentAction({ beneficiaries: S.beneficiaries, giftProjects: S.giftProjects, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, names.get(itemId) ?? ""), today: at.slice(0, 10) }, S.enrolments, b);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.enrolments = r.value;
  const pooled = await settlePoolNow(); // an enrolment that ended may have opened room
  await save({ ...config, beneficiaries: S.beneficiaries, enrolments: S.enrolments });
  return reply(pooled ? { warning: pooled } : {});
}

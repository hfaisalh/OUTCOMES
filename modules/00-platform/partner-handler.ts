/**
 * partner-handler.ts
 *
 * What it does: the partner's own slice, its answers to gifts (accept or refuse) (DECISIONS 254), and its own beneficiaries (add and complete, DECISIONS 260) (DECISIONS 249), the one answer a partner's sign-in may get. It is served from GET /api/outcomes when the session is a partner's, because the host allows only 12 functions. It answers with that partner's own slice of the data and nothing else.
 * Who calls it: outcomes-handler.ts and the tests. Depends on: http.ts (the sign-in check), store.ts, and the pure rule in modules/13-partner-portal/scope.ts.
 * Rules: the partner is always the one named in the signed session, never one named in the request. A partner that no longer exists gets 404, not an empty or a full picture.
 */

import { NEEDS_WORDS, PARTNER_FIELD, PARTNER_USERS, partnerActionNeeds } from "../13-partner-portal/partner-access.js";
import { applyPartnerUserAction, partnerPeople } from "./partner-users.js";
import { layersOf } from "./privileges-handler.js";
import { otherSideLabel, partnerDelegate, superOrgOf } from "./super-handler.js";
import { addedIdsOf, roleChoices, roleIdOf } from "../30-privileges/role-sets.js";
import { migrateGiftProjects } from "../06-projects/projects.js";
import { emptyRegister, type Register } from "../07-beneficiaries/beneficiaries.js";
import { emptyEnrolments, heldByBeneficiary, itemRulesOf } from "../07-beneficiaries/enrolments.js";
import { removeToKept } from "../07-beneficiaries/kept.js";
import { settlePool } from "../07-beneficiaries/waiting.js";
import type { SavedFeatures } from "../02-project-rules/kind-features.js";
import { emptyAssignments } from "../08-assignment/assignment.js";
import { emptyAllocations } from "../09-allocation/allocation.js";
import { emptyConfirmations } from "../11-confirmation/confirmation.js";
import { emptyProgress } from "../12-progress/progress.js";
import { partnerAnswer } from "../13-partner-portal/answer.js";
import { entryMessage, partnerEntry } from "../13-partner-portal/entry.js";
import { addMany, MAX_ROWS } from "../13-partner-portal/import.js";
import { giftDetails } from "../13-partner-portal/gift-details.js";
import { sharedFor, workAllocations, workProgress } from "../09-allocation/shared-work.js";
import { applyAgreementAction } from "../19-agreements/actions.js";
import { applyProposalAction } from "../29-proposals/actions.js";
import { partnerRequests } from "../29-proposals/quotes.js";
import { emptyProposals, type Proposals } from "../29-proposals/types.js";
import { allocatable } from "../04b-commitments/commitments.js";
import { perPeriodRule, DEFAULT_GRACE_DAYS } from "../05-outcomes/outcomes.js";
import { behindByKey, partnerNotice } from "../09-allocation/missed-payment.js";
import { partnerSlice, PARTNER_PERMISSION } from "../13-partner-portal/scope.js";
import { partnerHistory, type PartnerHistoryKind } from "../24-timeline/partner.js";
import { acceptPlace, upsertPlace } from "../14-locations/locations.js";
import { markRead } from "../18-automation/messages.js";
import { resolvedFeatures } from "../20-platform/features.js";
import { setOwnProfile } from "../13-partner-portal/profile.js";
import { applyCostAction, COST_CATEGORIES, emptyCosts } from "../15-partner-costs/costs.js";
import { changesBetween } from "./change-log.js";
import { defaultConfig, setupOf } from "./store.js";
import { json, need, text, type Deps, type HttpRequest, type HttpResponse } from "./http.js";

export async function handlePartner(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  if (req.method !== "GET" && req.method !== "POST") return text(404, "Not found.");
  const a = need(req, d, PARTNER_PERMISSION);
  if ("response" in a) return a.response;
  const config = (await d.store.getConfig(a.claims.org)) ?? defaultConfig();
  // Rule (DECISIONS 254): a partner may accept or refuse its own gifts, and nothing else. The answer is saved, then the partner's fresh slice is returned with a message.
  let message = "";
  let upload: { added: number; addedLines: number[]; skipped: { line: number; name: string; error: string }[] } | undefined; // the result of a CSV upload, listing the rows not added
  const workOrders = await d.store.listWorkOrders(a.claims.org);
  const migrated = migrateGiftProjects(config.projects ?? [], config.giftProjects ?? []);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const at = new Date(d.nowMs()).toISOString();
  // Rule (DECISIONS 421): what a partner's person may do follows its role. A request its role does not allow is refused with the reason.
  if (req.method === "POST") {
    const needs = partnerActionNeeds(String(body["action"] ?? ""));
    if (needs !== "" && !a.claims.perms.includes(needs)) return json(403, { error: NEEDS_WORDS[needs] ?? "Your role does not allow this." });
  }
  if (req.method === "POST" && typeof body["action"] === "string" && body["action"].startsWith("pnu-")) {
    // Rule (DECISIONS 421): the partner's administrator manages the partner's own people, and only them.
    const r = applyPartnerUserAction(config.logins ?? [], a.claims.partner as string, body, addedIdsOf(...(await layersOf(d, config))).partner);
    if (!r) return json(400, { error: "That request is not understood." });
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, logins: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, String(body["action"]), at)); } catch (e) { console.error("change log not written", e); }
    message = r.message;
    Object.assign(config, next);
  } else if (req.method === "POST" && typeof body["action"] === "string" && body["action"].startsWith("ben-")) {
    // Rule (DECISIONS 260): a partner adds and completes its own beneficiaries. Then admission is decided by completeness and the waiting list enrols by itself, as for any record.
    const mineProjects = migrated.giftProjects.filter((g) => g.partnerIds.includes(a.claims.partner as string));
    const names = new Map(workOrders.map((w) => [w.itemId, w.itemName]));
    const pool = (register: Register) => settlePool({ giftProjects: migrated.giftProjects, rulesOf: (itemId) => itemRulesOf(config.itemKinds ?? {}, (config.kindFeatures ?? {}) as SavedFeatures, itemId, names.get(itemId) ?? ""), today: at.slice(0, 10) }, register, config.enrolments ?? emptyEnrolments());
    let r: Exclude<ReturnType<typeof partnerEntry>, null | { error: string; similar: boolean }> | undefined;
    if (body["action"] === "ben-add-many") {
      // Rule (DECISIONS 271): many at once, each row added with the one-by-one rule; the rows that fail are listed, the others are kept, and the waiting list runs once.
      const rows = Array.isArray(body["rows"]) ? (body["rows"] as unknown[]).filter((x): x is { line: number; values: Record<string, string> } => typeof x === "object" && x !== null && typeof (x as { line?: unknown }).line === "number" && typeof (x as { values?: unknown }).values === "object" && (x as { values: Record<string, unknown> }).values !== null && Object.values((x as { values: Record<string, unknown> }).values).every((v) => typeof v === "string")) : [];
      if (rows.length === 0 || rows.length > MAX_ROWS) return json(400, { error: `Send between 1 and ${MAX_ROWS} rows.` });
      const many = addMany(config.beneficiaries ?? emptyRegister(), a.claims.partner as string, mineProjects.map((g) => g.id), rows, typeof body["targetProjectId"] === "string" ? body["targetProjectId"] : "", body["allowSimilar"] === true, at.slice(0, 10));
      const settledMany = pool(many.register);
      const next = { ...config, beneficiaries: settledMany.register, enrolments: settledMany.enrolments };
      if (many.added.length > 0) {
        await d.store.putConfig(a.claims.org, next);
        try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, "ben-add-many", at)); } catch (e) { console.error("change log not written", e); }
        Object.assign(config, next);
      }
      const ids = new Set(many.added.map((x) => x.id));
      const mine = settledMany.register.records.filter((b) => ids.has(b.id));
      const enrolled = mine.filter((b) => settledMany.enrolments.records.some((e) => e.beneficiaryId === b.id && e.status === "active")).length;
      const waiting = mine.filter((b) => b.eligibility === "ready").length - enrolled, review = mine.filter((b) => b.eligibility === "review").length;
      message = many.added.length === 0 ? "Nothing was added." : `Added ${many.added.length} beneficiar${many.added.length === 1 ? "y" : "ies"}: ${enrolled} enrolled, ${Math.max(0, waiting)} on the waiting list, ${review} needing details.${many.skipped.length > 0 ? ` ${many.skipped.length} not added.` : ""}`;
      upload = { added: many.added.length, addedLines: many.added.map((x) => x.line), skipped: many.skipped };
    } else if (body["action"] === "ben-remove") {
      // Rule (DECISIONS 508): a partner's administrator removes a beneficiary the partner entered. The record leaves the lists and is kept.
      const reg = config.beneficiaries ?? emptyRegister();
      const id = typeof body["id"] === "string" ? body["id"] : "";
      const gone = removeToKept(reg, id, heldByBeneficiary(config.enrolments ?? emptyEnrolments(), id), { side: "partner", name: a.claims.name, partnerId: a.claims.partner as string }, { reason: body["reason"], note: body["note"] }, at);
      if ("error" in gone) return json(400, { error: gone.error });
      const next = { ...config, beneficiaries: gone.value };
      await d.store.putConfig(a.claims.org, next);
      try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, "ben-remove", at)); } catch (e) { console.error("change log not written", e); }
      Object.assign(config, next);
      message = "Removed from your lists. The organisation keeps the record.";
    } else {
      const one = partnerEntry(config.beneficiaries ?? emptyRegister(), a.claims.partner as string, mineProjects.map((g) => g.id), body, at.slice(0, 10));
      if (!one) return json(400, { error: "That request is not open to a partner." });
      if ("error" in one) return json(400, { error: one.error, similar: one.similar });
      r = one;
    }
    const settled = r ? pool(r.register) : undefined;
    if (r && settled) {
      // Rule (DECISIONS 274): a place chosen from the search is kept in the organisation's list of places, once.
      const place = acceptPlace(body["location"]);
      const next = { ...config, beneficiaries: settled.register, enrolments: settled.enrolments, ...(place && place.id === body["locationId"] ? { locations: upsertPlace(config.locations ?? [], place) } : {}) };
      await d.store.putConfig(a.claims.org, next);
      try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, String(body["action"]), at)); } catch (e) { console.error("change log not written", e); }
      message = entryMessage(settled.register, settled.enrolments, migrated.giftProjects, r.id, r.added);
      Object.assign(config, next);
    }
  } else if (req.method === "POST" && body["action"] === "profile-set") {
    // Rule (DECISIONS 281): the one partner profile; a partner changes only its own part of it.
    const r = setOwnProfile(migrated.partners, a.claims.partner as string, body);
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, projects: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, "profile-set", at)); } catch (e) { console.error("change log not written", e); }
    message = "Profile saved.";
    Object.assign(config, next);
    migrated.partners = r.value;
  } else if (req.method === "POST" && body["action"] === "msg-read") {
    // Rule (DECISIONS 326): a partner marks its own messages read, the ones given or all. It cannot touch another partner's.
    const ids = Array.isArray(body["ids"]) ? (body["ids"] as unknown[]).filter((x): x is string => typeof x === "string") : "all";
    const next = { ...config, partnerMessages: markRead(config.partnerMessages ?? [], a.claims.partner as string, ids) };
    await d.store.putConfig(a.claims.org, next);
    Object.assign(config, next);
  } else if (req.method === "POST" && typeof body["action"] === "string" && body["action"].startsWith("agr-")) {
    // Rule (DECISIONS 343): a partner approves or declines an agreement MWF has sent it, its own only. It cannot make or change one.
    const agr = (config.agreements as never as import("../19-agreements/agreements.js").Agreements | undefined) ?? { records: [], counter: 0 };
    const r = applyAgreementAction(agr, body, { side: "partner", name: `${a.claims.name}`, partnerId: a.claims.partner as string }, at);
    if (!r) return json(400, { error: "That request is not open to a partner." });
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, agreements: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, String(body["action"]), at)); } catch (e) { console.error("change log not written", e); }
    message = r.message;
    Object.assign(config, next);
  } else if (req.method === "POST" && body["action"] === "prq-answer") {
    // Rule (DECISIONS 414): a partner prices, or declines to price, a line MWF asked it about. Its own requests only. It is a price, never an order.
    const r = applyProposalAction((config.proposals as Proposals | undefined) ?? emptyProposals(), body, { side: "partner", name: `${a.claims.name}`, partnerId: a.claims.partner as string }, at);
    if (!r) return json(400, { error: "That request is not open to a partner." });
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, proposals: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, "prq-answer", at)); } catch (e) { console.error("change log not written", e); }
    message = r.message;
    Object.assign(config, next);
  } else if (req.method === "POST" && typeof body["action"] === "string" && body["action"].startsWith("cost-")) {
    // Rule (DECISIONS 280): a partner records, corrects and removes its own costs. Record only: nothing is paid or approved.
    const mineProjects = migrated.giftProjects.filter((g) => g.partnerIds.includes(a.claims.partner as string)).map((g) => g.id);
    // The benefits a partner has activated on its profile, and those its projects offer.
    const me = migrated.partners.find((x) => x.id === a.claims.partner);
    const benefitIds = [...new Set([...(me?.itemIds ?? []), ...migrated.giftProjects.filter((g) => g.partnerIds.includes(a.claims.partner as string)).flatMap((g) => g.itemIds ?? [])])];
    const r = applyCostAction(config.partnerCosts ?? emptyCosts(), a.claims.partner as string, body, COST_CATEGORIES, mineProjects, benefitIds, `${a.claims.name}`, at);
    if (!r) return json(400, { error: "That request is not open to a partner." });
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, partnerCosts: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, String(body["action"]), at)); } catch (e) { console.error("change log not written", e); }
    message = r.message ?? "";
    Object.assign(config, next);
  } else if (req.method === "POST" && body["action"] === "cnf-delegate") {
    // Rule (DECISIONS 437): a super partner takes a batch to deliver through its own organisation instead of delivering it itself.
    const keys = Array.isArray(body["keys"]) ? body["keys"].filter((k): k is string => typeof k === "string") : typeof body["key"] === "string" ? [body["key"]] : [];
    const r = await partnerDelegate(d, a.claims.org, config, a.claims.partner as string, keys, a.claims.name, at);
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, confirmations: r.confirmations };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, "cnf-delegate", at)); } catch (e) { console.error("change log not written", e); }
    message = r.message;
    Object.assign(config, next);
  } else if (req.method === "POST") {
    const r = partnerAnswer(config.confirmations ?? emptyConfirmations(), (config.assignments ?? emptyAssignments()).records, a.claims.partner as string, body, a.claims.name, at);
    if ("error" in r) return json(400, { error: r.error });
    const next = { ...config, confirmations: r.value };
    await d.store.putConfig(a.claims.org, next);
    try { await d.store.addChanges(a.claims.org, changesBetween(config, next, a.claims.name, String(body["action"]), at)); } catch (e) { console.error("change log not written", e); }
    message = r.message;
    Object.assign(config, next);
  }
  // Names of the benefits, from the work orders. Only item id and name are taken, never a donor or an amount.
  const itemNames: Record<string, string> = {};
  for (const w of workOrders) if (w.itemName) itemNames[w.itemId] = w.itemName;
  // What the partner may know about each gift assigned to it (DECISIONS 259): no donor and no money. Only this partner's own gifts are looked at.
  // Rule (DECISIONS 437): a gift the partner delegated is worked in its own organisation, so it is no longer among the work it delivers here.
  const delegated = new Set((config.confirmations ?? emptyConfirmations()).records.filter((c) => c.partnerId === a.claims.partner && c.delegated).map((c) => c.key));
  const kept = { ...(config.assignments ?? emptyAssignments()), records: (config.assignments ?? emptyAssignments()).records.filter((x) => !(x.partnerId === a.claims.partner && delegated.has(x.key))) };
  const mineAssigned = kept.records.filter((x) => x.partnerId === a.claims.partner);
  // Rule (DECISIONS 339): a partner is told when a sponsor is behind on payment, and for how long, with nothing about the donor.
  const today = new Date(d.nowMs()).toISOString().slice(0, 10);
  const grace = config.graceDays ?? DEFAULT_GRACE_DAYS;
  const behind = behindByKey(allocatable(workOrders, perPeriodRule(setupOf(config).frameworks), today), today);
  const notices: Record<string, string> = {};
  for (const x of mineAssigned) { const n = partnerNotice(behind[x.key] ?? 0, grace); if (n) notices[x.key] = n; }
  // Rule (DECISIONS 342): a shared outcome is one piece of work for the partner. It starts when funded, and a step shows on every gift of it.
  const fwOfKey = new Map(workOrders.map((w) => [w.subscriptionId ? `sub:${w.subscriptionId}` : w.key, w.frameworkId ?? ""]));
  const allocs = config.allocations ?? emptyAllocations();
  const shared = sharedFor({ allocations: allocs.records, frameworks: setupOf(config).frameworks, frameworkOf: (k) => fwOfKey.get(k) ?? "", ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}) });
  const workAllocs = { ...allocs, records: workAllocations(allocs.records, shared) };
  const workSteps = { records: workProgress((config.progress ?? emptyProgress()).records, shared) };
  const details = giftDetails({ notices, assignments: mineAssigned, workOrders, frameworks: setupOf(config).frameworks, allocations: workAllocs.records, itemTimelines: config.itemTimelines ?? {} });
  const slice = partnerSlice({
    itemNames,
    giftDetails: details,
    partners: migrated.partners,
    giftProjects: migrated.giftProjects,
    register: config.beneficiaries ?? emptyRegister(),
    enrolments: config.enrolments ?? emptyEnrolments(),
    assignments: kept,
    confirmations: config.confirmations ?? emptyConfirmations(),
    progress: workSteps,
    allocations: workAllocs,
    costs: config.partnerCosts?.records ?? [],
    messages: config.partnerMessages ?? [],
    agreements: ((config.agreements as { records: never[] } | undefined)?.records ?? []) as never,
  }, a.claims.partner as string);
  // Rule (DECISIONS 354): a partner may ask for the History of one gift assigned to it or one beneficiary it gave ("gift:<key>" or "beneficiary:<id>"). It is built from the partner's own slice only. A thing that is not the partner's own, or that does not exist, is a plain 404, the same for both.
  const asked = req.method === "GET" ? req.query["history"] : undefined;
  if (typeof asked === "string") {
    const cut = asked.indexOf(":"), kind = asked.slice(0, cut), id = asked.slice(cut + 1);
    const found = slice && cut > 0 && id.length > 0 && id.length <= 120 && (kind === "gift" || kind === "beneficiary") ? partnerHistory(slice, kind as PartnerHistoryKind, id) : undefined;
    return found ? json(200, { history: { kind, id, events: found.events } }, { "cache-control": "no-store" }) : json(404, { error: "Not found." });
  }
  // Rule (DECISIONS 414): the price requests sent to this partner, without the funder or any price but its own.
  const priceRequests = partnerRequests((config.proposals as Proposals | undefined) ?? emptyProposals(), a.claims.partner as string);
  // Rule (DECISIONS 421): the role of the person signed in, so the screen shows only what it may do; and, for the administrator, the partner's people.
  // Rule (DECISIONS 435): the screen names the role the person really holds and what it gives now, a changed or added role included. A member of staff looking as the partner has no account here, so none is named.
  const layers = await layersOf(d, config), me = (config.logins ?? []).find((l) => `login-${l.email}` === a.claims.sub);
  const choice = me ? roleChoices("partner", ...layers).find((r) => r.id === roleIdOf("partner", me.access, ...layers)) : undefined;
  const held = choice ? { roleName: choice.name, roleWhat: choice.what } : {};
  const superOrg = await superOrgOf(d, a.claims.org, a.claims.partner as string), otherSide = await otherSideLabel(d, a.claims);
  const mine = { ...held, ...(superOrg ? { superOrg } : {}), ...(otherSide ? { otherSide } : {}), role: a.claims.perms.includes(PARTNER_USERS) ? "admin" : a.claims.perms.includes(PARTNER_FIELD) ? "field" : "viewer", ...(a.claims.perms.includes(PARTNER_USERS) ? { people: partnerPeople(config.logins ?? [], a.claims.partner as string), roles: roleChoices("partner", ...(await layersOf(d, config))) } : {}) }; // the roles its people can be given, added ones included (DECISIONS 430)
  return slice ? json(200, message ? { ...slice, priceRequests, ...mine, features: resolvedFeatures(config.features), message, ...(upload ? { upload } : {}) } : { ...slice, priceRequests, ...mine, features: resolvedFeatures(config.features) }, { "cache-control": "no-store" }) : json(404, { error: "This partner was not found." });
}

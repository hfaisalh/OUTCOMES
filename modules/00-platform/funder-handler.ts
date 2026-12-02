/**
 * funder-handler.ts
 *
 * What it does: a funder's sign-in on /api/outcomes (DECISIONS 417). Reading gives the funder's own slice (its proposals, what waits for its approval, progress, and each beneficiary or outcome as a donor's report tells it) and, for its administrator, its own people. Writing: approve or decline (fnd-approve, fnd-decline) and manage its people (fnu-*).
 * Who calls it: outcomes-handler.ts, when the session is a funder's. Depends on: http.ts, store.ts, the proposals rules, the donor facts of the outbox, funder-users.ts and the release saver of the Proposals action.
 * Data flow: the request in; anything changed saved (proposals, work orders released, people); the fresh slice back, with a message.
 *
 * Rules:
 * - Rule: everything is the funder's own: its id comes from the signed session, never from the request.
 * - Rule: approving or declining needs the approve permission; managing people needs the people permission (an administrator).
 */

import { migrateGiftProjects } from "../06-projects/projects.js";
import { gatherFacts } from "../23-outbox/facts.js";
import { applyFunderDecision } from "../29-proposals/actions.js";
import { FUNDER_APPROVE, FUNDER_PERMISSION, FUNDER_USERS } from "../29-proposals/funder-access.js";
import { funderSlice, type DonorFacts } from "../29-proposals/funder-view.js";
import { emptyProposals, type Proposals } from "../29-proposals/types.js";
import { batchSizeOf } from "../08-assignment/batches.js";
import { changesBetween } from "./change-log.js";
import { applyFunderUserAction, funderPeople } from "./funder-users.js";
import { layersOf } from "./privileges-handler.js";
import { addedIdsOf, roleChoices } from "../30-privileges/role-sets.js";
import { json, need, text, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { saveReleases } from "./outcomes/proposals.js";
import { newState } from "./outcomes/state.js";
import { defaultConfig, setupOf, type OrgConfig } from "./store.js";

// The donor facts of every gift a proposal released, by the key they are kept under (the plan for a living line).
async function factsOf(d: Deps, org: string, config: OrgConfig, today: string, nowIso: string): Promise<{ gifts: { key: string; proposalId: string; lineId: string }[]; facts: Map<string, DonorFacts> }> {
  const workOrders = await d.store.listWorkOrders(org);
  const made = workOrders.filter((w) => w.proposal);
  const gifts = [...new Map(made.map((w) => { const key = w.subscriptionId ? `sub:${w.subscriptionId}` : w.key; return [key, { key, proposalId: w.proposal!.id, lineId: w.proposal!.line }] as const; })).values()];
  const S = newState(config, migrateGiftProjects(config.projects ?? [], config.giftProjects ?? []), nowIso);
  const all = gatherFacts({ today, workOrders, assignments: S.assignments.records, allocations: S.allocations.records, progress: S.progress.records, frameworks: setupOf(config).frameworks, outcomeTypes: S.outcomeTypes, behind: {}, partners: S.projects, giftProjects: S.giftProjects, beneficiaries: S.beneficiaries.records, enrolments: S.enrolments.records, ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}), batchSize: (id) => batchSizeOf(S.projects.find((x) => x.id === id)) });
  const wanted = new Set(gifts.map((g) => g.key));
  // Rule (privacy): only what a donor's report holds is kept: never the partner, the donor's id or the project's partners.
  const facts = new Map(all.filter((f) => wanted.has(f.key)).map((f) => [f.key, { key: f.key, benefit: f.benefit, beneficiaryFirst: f.beneficiaryFirst, outcomeRef: f.outcomeRef, progressText: f.progressText, percent: f.percent, living: f.living, allocatedOn: f.allocatedOn, completedOn: f.completedOn, phases: f.progress.steps.filter((s) => s.kind === "phase").map((s) => ({ label: s.label, state: s.done ? "done" as const : s.due !== "" ? "due" as const : "later" as const, when: (s.done ? s.doneAt : s.due).slice(0, 10) })) } satisfies DonorFacts]));
  return { gifts, facts };
}

export async function handleFunder(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  if (req.method !== "GET" && req.method !== "POST") return text(404, "Not found.");
  const a = need(req, d, FUNDER_PERMISSION);
  if ("response" in a) return a.response;
  const org = a.claims.org, funderId = a.claims.funder as string, perms = a.claims.perms;
  let config = (await d.store.getConfig(org)) ?? defaultConfig();
  const body = (req.body ?? {}) as Record<string, unknown>;
  const at = new Date(d.nowMs()).toISOString();
  let message = "";
  const save = async (next: OrgConfig, what: string) => { await d.store.putConfig(org, next); try { await d.store.addChanges(org, changesBetween(config, next, `${a.claims.name} (funder)`, what, at)); } catch (e) { console.error("change log not written", e); } config = next; };
  if (req.method === "POST") {
    const action = String(body["action"] ?? "");
    if (action === "fnd-approve" || action === "fnd-decline") {
      if (!perms.includes(FUNDER_APPROVE)) return json(403, { error: "Your access does not include approving. Ask your administrator." });
      const r = applyFunderDecision((config.proposals as Proposals | undefined) ?? emptyProposals(), funderId, String(body["id"] ?? ""), action === "fnd-approve", body["note"], a.claims.name, at);
      if ("error" in r) return json(400, { error: r.error });
      await saveReleases(d, org, config, r.releases);
      await save({ ...config, proposals: r.value }, action);
      message = r.message;
    } else if (action.startsWith("fnu-")) {
      if (!perms.includes(FUNDER_USERS)) return json(403, { error: "Only your administrator can manage your people." });
      const r = applyFunderUserAction(config.logins ?? [], funderId, body, addedIdsOf(...(await layersOf(d, config))).funder);
      if (!r) return json(400, { error: "That request is not understood." });
      if ("error" in r) return json(400, { error: r.error });
      await save({ ...config, logins: r.value }, action);
      message = r.message;
    } else return json(400, { error: "That request is not open to a funder." });
  }
  const { gifts, facts } = await factsOf(d, org, config, at.slice(0, 10), at);
  const slice = funderSlice((config.proposals as Proposals | undefined) ?? emptyProposals(), funderId, gifts, facts);
  if (!slice) return json(404, { error: "This funder was not found." });
  return json(200, { ...slice, orgName: config.orgName ?? "", canApprove: perms.includes(FUNDER_APPROVE), ...(perms.includes(FUNDER_USERS) ? { people: funderPeople(config.logins ?? [], funderId), roles: roleChoices("funder", ...(await layersOf(d, config))) } : {}), ...(message ? { message } : {}) }, { "cache-control": "no-store" });
}

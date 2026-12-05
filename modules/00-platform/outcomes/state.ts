/**
 * state.ts
 *
 * What it does: the records one outcomes request reads and may change, kept together in one object (S), the answer every request sends back (the whole picture), and the step that gives older outcomes and allocations their IDs.
 * Who calls it: outcomes-handler.ts, which builds the state once per request, and context.ts for its type. Depends on: store.ts (the saved configuration) and the pure rules of each module whose records are kept here.
 * Data flow: the saved OrgConfig in, one State out; the actions change State in place; reply() turns State and the config into the JSON the screens draw from.
 *
 * Rules:
 * - Rule: every answer carries the whole picture (all the records the page draws from), so a page never has to ask twice. The few things an answer changes are passed in `over`.
 * - Rule (DECISIONS 105): every outcome and allocation has an ID. Any without one are given one, so older ones get theirs too.
 */

import { normaliseSteps } from "../../09-allocation/order.js";
import { starterOutcomeTypes } from "../../05-outcomes/outcome-types.js";
import { ensureRefs, withPrefixes } from "../../05-outcomes/refs.js";
import { DEFAULT_GRACE_DAYS } from "../../05-outcomes/outcomes.js";
import { emptyRegister } from "../../07-beneficiaries/beneficiaries.js";
import { withoutKept } from "../../07-beneficiaries/kept.js"; // removed records are never sent to a page unasked (DECISIONS 508)
import { emptyAllocations } from "../../09-allocation/allocation.js";
import { carryOver, type Agreements } from "../../19-agreements/agreements.js";
import { emptyTemplates, type Templates } from "../../22-templates/templates.js";
import { emptyProposals, type Proposals } from "../../29-proposals/types.js";
import { emptyOutbox, type Outbox } from "../../23-outbox/types.js";
import { publicOutbox } from "../../25-report-page/public.js";
import { maskEmail } from "../../25-report-page/donor-email.js";
import { pendingReleases } from "../../09-allocation/missed-payment.js";
import { emptyAssignments } from "../../08-assignment/assignment.js";
import { emptyConfirmations } from "../../11-confirmation/confirmation.js";
import { emptyProgress } from "../../12-progress/progress.js";
import { emptyEnrolments } from "../../07-beneficiaries/enrolments.js";
import { featureOn, resolvedFeatures } from "../../20-platform/features.js";
import { emptyGovernance } from "../../36-governance/types.js";
import { json, type HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";

// --- The records of one request ---
// `migrated` is the setup with projects made from older CRM names (DECISIONS 76).
export function newState(config: OrgConfig, migrated: { partners: NonNullable<OrgConfig["projects"]>; giftProjects: NonNullable<OrgConfig["giftProjects"]> }, nowIso: string) {
  return {
      outcomes: config.outcomes ?? [],
      outcomeAllocations: config.outcomeAllocations ?? [],
      projects: migrated.partners,
      giftProjects: migrated.giftProjects,
      nodes: config.nodes ?? [],
      graceDays: config.graceDays ?? DEFAULT_GRACE_DAYS,
      payRules: config.payRules ?? {}, // the payment reading numbers (DECISIONS 395)
      releaseHolds: config.releaseHolds ?? [],
      // Rule (DECISIONS 343): the agreements library. A partner with rates on its profile and no agreements yet gets one carried over, so nothing in use stops.
      agreements: ((config.agreements as Agreements | undefined) ?? carryOver(migrated.partners, "Carried over", nowIso)) as Agreements,
      templates: ((config.templates as Templates | undefined) ?? emptyTemplates()) as Templates, // the report and feedback templates (DECISIONS 350)
      proposals: ((config.proposals as Proposals | undefined) ?? emptyProposals()) as Proposals, // funders, catalogues and proposals (DECISIONS 414)
      outbox: ((config.outbox as Outbox | undefined) ?? emptyOutbox()) as Outbox, // the communications outbox (DECISIONS 352)
      renewalDays: config.renewalDays ?? 60,
      releaseLog: config.releaseLog ?? [],
      requireRef: config.requireRef === true,
      partnerTypes: config.partnerTypes ?? [],
      partnerFields: config.partnerFields ?? [],
      outcomeTypes: withPrefixes(config.outcomeTypes ?? starterOutcomeTypes()),
      idCounters: config.idCounters ?? {},
      beneficiaries: config.beneficiaries ?? emptyRegister(), // the Beneficiary register (DECISIONS 163)
      enrolments: config.enrolments ?? emptyEnrolments(), // who is enrolled where (DECISIONS 167)
      allocations: config.allocations ?? emptyAllocations(), // which place each assigned gift fills (DECISIONS 175)
      assignments: config.assignments ?? emptyAssignments(), // which partner each gift was assigned to (DECISIONS 170)
      confirmations: config.confirmations ?? emptyConfirmations(), // the partners' answers to those assignments (DECISIONS 231)
      progress: config.progress ?? emptyProgress(), // the steps taken after allocation, and the batches closed (DECISIONS 232)
      extra: {} as Record<string, unknown>, // what an action adds to the answer
      poolTouched: false, // true once the pool rule changed anything, so a project save that did not touch it leaves the register's saved shape alone
  };
}
export type State = ReturnType<typeof newState>;

// --- The answer: the whole picture ---
export function replier(S: State, config: OrgConfig, behind: Record<string, number>, todayStr: string, seeOutbox = false, host: { ready: boolean; secretFound: boolean; codesByEmail: boolean } = { ready: false, secretFound: false, codesByEmail: false }): (over?: Record<string, unknown>) => HttpResponse {
  // Rule (DECISIONS 352): the outbox holds report links, so only staff who may change settings are given it, and only while its feature is on.
  return (over: Record<string, unknown> = {}) => json(200, { agreements: S.agreements, proposals: S.proposals, templates: S.templates, ...(featureOn(config.features, "governance") ? { governance: config.governance ?? emptyGovernance() } : {}), ...(seeOutbox ? { outbox: publicOutbox(S.outbox, (id) => (S.outbox.settings.keepDonorEmail === true && config.donorEmails?.[id] ? maskEmail(config.donorEmails[id] as string) : ""), { ...host, email: config.email ? { ...config.email } : undefined }) } : {}), behind, releases: pendingReleases(S.allocations.records, behind, S.graceDays, S.releaseHolds, todayStr), releaseHolds: S.releaseHolds.filter((h) => h.until > todayStr), releaseLog: (config.releaseLog ?? []).slice(-50), outcomes: S.outcomes, outcomeAllocations: S.outcomeAllocations, projects: S.projects, giftProjects: S.giftProjects, nodes: S.nodes, graceDays: S.graceDays, payRules: S.payRules, renewalDays: S.renewalDays, requireRef: S.requireRef, partnerTypes: S.partnerTypes, partnerFields: S.partnerFields, outcomeTypes: S.outcomeTypes, idCounters: S.idCounters, beneficiaries: withoutKept(S.beneficiaries), enrolments: S.enrolments, assignments: S.assignments, confirmations: S.confirmations, progress: S.progress, allocations: S.allocations, locations: config.locations ?? [], priorityGifts: config.priorityGifts ?? [], allocationSteps: normaliseSteps(config.allocationSteps), partnerCosts: config.partnerCosts?.records ?? [], itemIcons: config.itemIcons ?? {}, itemKinds: config.itemKinds ?? {}, itemUnits: config.itemUnits ?? {}, itemTimelines: config.itemTimelines ?? {}, features: resolvedFeatures(config.features), orgProfile: config.orgProfile ?? {}, reps: config.reps ?? [], qaMarks: config.qaMarks ?? {}, orgName: config.orgName ?? "", autoRules: config.autoRules ?? {}, ...(config.autoLast ? { autoLast: config.autoLast } : {}), kindFeatures: config.kindFeatures ?? {}, ...over });
}

// --- IDs for older records ---
export function settleIds(S: State, config: OrgConfig): boolean {
  const r = ensureRefs({ outcomes: S.outcomes, outcomeAllocations: S.outcomeAllocations, counters: S.idCounters }, S.outcomeTypes, config.allocationPrefix);
  ({ outcomes: S.outcomes, outcomeAllocations: S.outcomeAllocations, counters: S.idCounters } = r);
  return r.changed;
}

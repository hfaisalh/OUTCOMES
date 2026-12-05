/**
 * live-reply.ts
 *
 * What it does: puts the server's answer to one change into the shell state, and says what happened in words (removed, moved, allocated).
 * Who calls it: app/outcomes/outcome-change.ts, when signed in.
 * Depends on: app/state.ts and the answer type of app/shared/api.ts.
 */

import { changeOutcomes } from "../shared/api";
import { state } from "../state";
import { applyTemplateReply } from "../templates/templates-reply";
import { applyOutboxReply } from "../communications/communications-reply";
import { applyGovernanceReply } from "../governance/governance-ui";
import { noteStoreTest } from "../setup/doc-store-card";
import { forgetHistory } from "../timeline/timeline-load";

export function applyLiveReply(r: Awaited<ReturnType<typeof changeOutcomes>>, body: Record<string, unknown>): void {
      state.outcomes = r.outcomes;
      state.outcomeAllocations = r.outcomeAllocations;
      state.projects = r.projects ?? state.projects;
      state.giftProjects = r.giftProjects ?? state.giftProjects;
      state.nodes = r.nodes ?? state.nodes;
      state.graceDays = r.graceDays ?? state.graceDays; state.payRules = r.payRules ?? state.payRules; state.renewalDays = r.renewalDays ?? state.renewalDays; state.agreements = r.agreements ?? state.agreements; state.proposals = r.proposals ?? state.proposals; state.proposalReleased = Number(r.released ?? 0);
      if (r.templates) { if (String(body["action"] ?? "").startsWith("tpl-")) applyTemplateReply(r.templates, body, r.templateNote ?? { id: "", message: "", warnings: [] }); else state.templates = r.templates; } // the report templates (DECISIONS 350)
      if (r.docStore) state.docStore = r.docStore; // the document store (DECISIONS 520)
      if (r.docStoreNote) noteStoreTest(r.docStoreNote);
      if (r.projectFile) state.projectFile = r.projectFile; // evidence just filed (DECISIONS 533)
      if (r.evidence) state.evidence = r.evidence; // the evidence checklists (DECISIONS 534)
      if (r.completions) state.completions = r.completions; // the actual costs for completion reports (DECISIONS 532)
      if (r.distributions) state.distributions = r.distributions; // the distribution record (DECISIONS 532)
      if (r.sourceOrders) state.sourceOrders = r.sourceOrders; // Sources and Source orders (DECISIONS 531)
      if (r.diary) state.diary = r.diary; // the updates diary (DECISIONS 530)
      if (r.governance) applyGovernanceReply(r.governance, r.governanceNote); // Governance (DECISIONS 515)
      if (r.outbox) applyOutboxReply(r.outbox, r.outboxNote, r.outboxFile); // the communications outbox (DECISIONS 352)
      forgetHistory(); // what a history read from the change log is out of date after any change (DECISIONS 353)
      state.requireRef = r.requireRef ?? state.requireRef;
      state.partnerTypes = r.partnerTypes ?? state.partnerTypes;
      state.partnerFields = r.partnerFields ?? state.partnerFields;
      state.outcomeTypes = r.outcomeTypes ?? state.outcomeTypes;
      state.idCounters = r.idCounters ?? state.idCounters;
      state.beneficiaries = r.beneficiaries ?? state.beneficiaries;
      state.locations = r.locations ?? state.locations;
      state.partnerCosts = r.partnerCosts ?? state.partnerCosts;
      state.priorityGifts = r.priorityGifts ?? state.priorityGifts;
      state.behind = r.behind ?? state.behind; state.releases = r.releases ?? state.releases; state.releaseHolds = r.releaseHolds ?? state.releaseHolds; state.releaseLog = r.releaseLog ?? state.releaseLog;
      state.allocationSteps = r.allocationSteps ?? state.allocationSteps;
      state.itemUnits = r.itemUnits ?? state.itemUnits; state.itemTimelines = r.itemTimelines ?? state.itemTimelines; state.autoRules = r.autoRules ?? state.autoRules; state.features = r.features ?? state.features; state.orgProfile = r.orgProfile ?? state.orgProfile; state.reps = r.reps ?? state.reps; state.qaMarks = r.qaMarks ?? state.qaMarks; if (r.orgName && state.me) state.me.orgName = r.orgName; // the Profile card (DECISIONS 452) state.autoLast = r.autoLast ?? state.autoLast;
      state.enrolments = r.enrolments ?? state.enrolments;
      state.assignments = r.assignments ?? state.assignments;
      state.confirmations = r.confirmations ?? state.confirmations;
      state.progress = r.progress ?? state.progress;
      state.allocations = r.allocations ?? state.allocations;
      state.itemIcons = r.itemIcons ?? state.itemIcons;
      state.itemKinds = r.itemKinds ?? state.itemKinds;
      state.kindFeatures = r.kindFeatures ?? state.kindFeatures;
      if (body["action"] === "remove-many") state.message = `Removed ${r.removed ?? 0}${r.kept ? `, kept ${r.kept} that hold commitments` : ""}.`;
      else if (body["action"] === "adopt-legacy") state.message = `Moved ${(r as unknown as { moved?: number }).moved ?? 0} into the partner.`;
      else if (body["action"] === "clear-legacy") state.message = `Removed ${(r as unknown as { removed?: number }).removed ?? 0} and released ${(r as unknown as { released?: number }).released ?? 0} gifts.`;
      else if (body["action"] === "auto") state.message = `Allocated ${r.allocated ?? 0}, released ${r.released ?? 0}, ${r.unallocated?.length ?? 0} waiting.`;
      else state.message = r.warning ?? "";
}

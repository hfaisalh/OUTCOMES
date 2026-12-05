/**
 * table.ts
 *
 * What it does: the list of outcomes actions. Each action name maps to the function that handles it. A new action is one new line here and one new function in its feature file, so no existing action is ever edited to add another.
 * Who calls it: outcomes-handler.ts, for every change. Depends on: the action files in this folder.
 * Data flow: the action name from the request in, the function that handles it out.
 *
 * Rules:
 * - Rule: an exact name is looked up first, then a prefix (asg-, agr-, prp-, alc-, prg-, cnf-, ben-, enr-, kf-, ot-, obx-, tpl-, gov-, dry-, so-, dst-). So ben-erase and ben-area win over ben-, and ot-starters over ot-.
 * - Rule: an action no one claims goes to the projects handler, which answers "not understood" if it does not know it.
 */

import type { Action } from "./context.js";
import { agreementAction } from "./agreements.js";
import { proposalAction } from "./proposals.js";
import { docStoreAction } from "./doc-store.js";
import { docUpload } from "./doc-upload.js";
import { diaryAction } from "./diary.js";
import { sourceOrderAction } from "./source-orders.js";
import { distributionAction } from "./distributions.js";
import { completionAction } from "./completions.js";
import { projectFileUpload } from "./project-file.js";
import { evidenceAction } from "./evidence.js";
import { governanceAction } from "./governance.js";
import { testingAction } from "./testing.js";
import { allocationAction, allocationSteps, giftPriority } from "./allocation.js";
import { assignmentAction } from "./assignment.js";
import { autoNote, autoRule, autoRun, autoSweep, featureSet } from "./automation.js";
import { beneficiaryAction, beneficiaryErase, benArea, enrolmentAction } from "./beneficiaries.js";
import { confirmationAction } from "./confirmation.js";
import { itemIcon, itemKind, itemKindsAccept, itemTimeline, itemUnits, kindFeatures } from "./items.js";
import { progressAction } from "./progress.js";
import { projectAction } from "./projects.js";
import { activeAction, addOutcome, adoptLegacyAction, allocateInNodeAction, allocateInPartnerAction, approveRelease, autoAllocateAction, clearLegacyAction, moveOne, releaseOne, removeMany, removeOne } from "./records.js";
import { releaseDecision } from "./release.js";
import { sampleScenarioLoad, sampleScenarioRemove, sampleSetup } from "./sample.js";
import { setGrace, setPayRuleAction, setRenewal, setRequireRef } from "./settings.js";
import { templateAction } from "./templates.js";
import { outboxAction } from "./outbox.js";
import { emailSave, emailTest, outboxSend } from "./outbox-send.js";
import { continuationAction, continuationManyAction } from "./continuation.js";
import { giftBenefitAction } from "./gift-benefit.js";
import { salesforceRemoveAction } from "./salesforce.js";
import { donorAnswerAction, donorMatchesSave } from "./donor-match.js";
import { outcomeTypeAction, outcomeTypeStarters } from "./types.js";
import { superAnswer } from "../super-handler.js";
import { profileSet } from "./profile.js";

// --- Exact names ---
const EXACT = new Map<string, Action>([
  ["item-icon", itemIcon], ["item-kind", itemKind], ["item-kinds-accept", itemKindsAccept], ["item-units", itemUnits], ["item-timeline", itemTimeline],
  ["rel-approve", releaseDecision], ["rel-wait", releaseDecision],
  ["sample-scenario-remove", sampleScenarioRemove], ["sample-scenario-load", sampleScenarioLoad], ["sample-load", sampleSetup], ["sample-remove", sampleSetup],
  ["ben-erase", beneficiaryErase], ["ben-area", benArea], ["plan-continuation", continuationAction], ["plan-continuation-many", continuationManyAction], ["gift-benefit", giftBenefitAction], ["sf-remove", salesforceRemoveAction], ["donor-matches-save", donorMatchesSave], ["donor-answer", donorAnswerAction], ["alloc-steps", allocationSteps], ["gift-priority", giftPriority],
  ["feature-set", featureSet], ["auto-rule", autoRule], ["auto-note", autoNote], ["auto-sweep", autoSweep], ["auto-run", autoRun],
  ["ot-starters", outcomeTypeStarters], ["profile-set", profileSet], ["gov-doc-upload", docUpload], ["pcr-save", completionAction], ["pjf-upload", projectFileUpload], ["evd-set", evidenceAction], ["store-save", docStoreAction], ["store-test", docStoreAction], ["qa-mark", testingAction], ["qa-unmark", testingAction],
  ["sup-accept", superAnswer], ["sup-refuse", superAnswer], // a super partner answers what was handed to it (DECISIONS 436)
  ["obx-email-save", emailSave], ["obx-email-test", emailTest], ["obx-send", outboxSend],
  ["add", addOutcome], ["active", activeAction], ["remove-many", removeMany], ["remove", removeOne], ["auto", autoAllocateAction], ["move", moveOne],
  ["allocate-in-node", allocateInNodeAction], ["allocate-in-partner", allocateInPartnerAction], ["adopt-legacy", adoptLegacyAction], ["clear-legacy", clearLegacyAction],
  ["set-require-ref", setRequireRef], ["set-renewal", setRenewal], ["set-grace", setGrace], ["set-pay-rule", setPayRuleAction], ["approve-release", approveRelease], ["release", releaseOne],
]);

// --- Prefixes, in the order they are tried ---
const PREFIXED: [string, Action][] = [
  ["asg-", assignmentAction], ["agr-", agreementAction], ["prp-", proposalAction], ["alc-", allocationAction], ["prg-", progressAction], ["cnf-", confirmationAction],
  ["ben-", beneficiaryAction], ["enr-", enrolmentAction], ["kf-", kindFeatures], ["ot-", outcomeTypeAction], ["obx-", outboxAction], ["gov-", governanceAction], ["dry-", diaryAction], ["so-", sourceOrderAction], ["dst-", distributionAction], ["tpl-", templateAction],
];

// --- The lookup ---
export function actionFor(action: unknown): Action {
  if (typeof action !== "string") return projectAction;
  return EXACT.get(action) ?? PREFIXED.find(([p]) => action.startsWith(p))?.[1] ?? projectAction;
}

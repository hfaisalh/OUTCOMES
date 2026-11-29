/**
 * facts.ts
 *
 * What it does: gathers what the outbox needs to know about each assigned gift (DECISIONS 352): who the donor is, what the gift pays for, where it stands in Progress, whether payments are behind, whether its place was released or its plan completed, and the words that go into a message. It only reads and joins what the engine already holds.
 * Who calls it: build.ts (to find what is due), the server (modules/00-platform/outcomes/outbox.ts) and the demo, which pass in the same records the pages use. Depends on: the Progress rules (modules/12-progress), shared work (modules/09-allocation) and the record types of the other modules. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the records of the organisation and today in; one GiftFacts for each assigned gift out.
 *
 * Rules:
 * - Rule (privacy): a fact about a beneficiary is the first name only. No surname, place, ID number or contact detail is ever read here, because none can reach a message.
 * - Rule: the donor is the supporter on the gift's first payment, shown by display name. The email is never read.
 * - Rule: a recurring gift is one gift ("sub:" and its subscription id), however many payments it has, as everywhere else in OUTCOMES.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { reportLoopOf } from "../02-project-rules/workflows.js";
import type { OutcomeType } from "../05-outcomes/outcome-types.js";
import { typeForFramework } from "../05-outcomes/outcome-types.js";
import type { Assignment } from "../08-assignment/assignment.js";
import type { Allocation } from "../09-allocation/allocation.js";
import { sharedFor } from "../09-allocation/shared-work.js";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { standings, stepsFor, type GiftStanding } from "../12-progress/context.js";
import type { ProgressEntry } from "../12-progress/progress.js";

export interface GatherInput {
  today: string; // YYYY-MM-DD
  workOrders: WorkOrder[];
  assignments: Assignment[];
  allocations: Allocation[];
  progress: ProgressEntry[];
  frameworks: FrameworkTemplate[];
  outcomeTypes: OutcomeType[];
  behind: Record<string, number>; // days each recurring gift is behind on payment
  partners: { id: string; name: string }[];
  giftProjects: { id: string; name: string }[];
  beneficiaries: { id: string; name: string }[];
  enrolments: { id: string; beneficiaryId: string }[];
  itemUnits?: Record<string, number>;
  batchSize: (partnerId: string) => number;
}

export interface GiftFacts {
  key: string;
  donorId: string;
  donorName: string;
  itemId: string;
  benefit: string;
  workflow: FrameworkTemplate | undefined;
  type: OutcomeType | undefined;
  amount: string;
  since: string; // DD/MM/YY
  project: string;
  partner: string;
  beneficiaryFirst: string;
  outcomeRef: string;
  progress: GiftStanding;
  progressText: string;
  percent: string;
  nextDue: string; // DD/MM/YY or ""
  living: boolean; // the workflow repeats its report while payments continue
  loopDays: number; // the days between the rounds of a repeating report, 0 when it does not repeat
  shared: boolean; // one outcome funded by several gifts
  behindDays: number;
  allocatedOn: string; // YYYY-MM-DD, "" when not allocated
  releasedOn: string; // the day the place was released for missed payments, "" when it was not
  planCompletedOn: string; // the day the plan completed and a beneficiary's place was kept for the sponsor, "" when it did not
  stoppedOn: string; // the latest day the gift's allocation ended for its plan completing, being cancelled or released, "" when it did not
  completedOn: string; // the day the Complete step was taken, "" when not yet
  lastDoneOn: string; // the day of the latest step that is done, "" when none: a report of delivered work says its work was completed on this day when the Complete step is not taken yet
  feedbackOn: string; // the day the Feedback step was taken, "" when not yet
  asksFeedback: boolean;
}

// --- Small helpers ---
const day = (iso: string): string => iso.slice(0, 10);
export const dmy = (iso: string): string => (iso === "" ? "" : `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`);
const num = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const firstWord = (s: string): string => s.trim().split(/\s+/)[0] ?? "";
const list = (items: string[]): string => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

// The payments of one gift: a recurring gift has a line for each instalment, a one-off payment has one.
function linesOf(key: string, workOrders: WorkOrder[]): WorkOrder[] {
  const lines = key.startsWith("sub:") ? workOrders.filter((w) => w.subscriptionId === key.slice(4)) : workOrders.filter((w) => w.key === key);
  return [...lines].sort((a, b) => a.paidDate.localeCompare(b.paidDate) || a.key.localeCompare(b.key));
}

// --- Gather ---
// The workflow of a gift, from its first payment. "" when it has none.
export const frameworkIdOf = (key: string, workOrders: WorkOrder[]): string => linesOf(key, workOrders)[0]?.frameworkId ?? "";

export function gatherFacts(a: GatherInput): GiftFacts[] {
  const frameworkOf = (key: string): string => frameworkIdOf(key, a.workOrders);
  const shared = sharedFor({ allocations: a.allocations, frameworks: a.frameworks, frameworkOf, ...(a.itemUnits ? { itemUnits: a.itemUnits } : {}) });
  const stands = new Map(standings({ shared, assignments: a.assignments, allocations: a.allocations, frameworkOf, frameworks: a.frameworks, sizeOf: a.batchSize, today: a.today }, a.progress).map((s) => [s.key, s]));
  const out: GiftFacts[] = [];
  for (const asg of a.assignments) {
    const lines = linesOf(asg.key, a.workOrders);
    const first = lines[0];
    const progress = stands.get(asg.key);
    if (!first || !progress) continue;
    const fw = a.frameworks.find((f) => f.id === frameworkOf(asg.key));
    const mine = a.allocations.filter((p) => p.key === asg.key);
    const live = mine.filter((p) => p.to === undefined);
    const placeOf = [...(live.length > 0 ? live : mine)].filter((p) => p.kind === "beneficiary").sort((x, y) => y.at.localeCompare(x.at))[0];
    const person = placeOf ? a.beneficiaries.find((b) => b.id === a.enrolments.find((e) => e.id === placeOf.enrolmentId)?.beneficiaryId) : undefined;
    const outcome = [...mine].filter((p) => p.kind === "outcome" && p.outcomeRef !== "").sort((x, y) => y.at.localeCompare(x.at))[0];
    const endedOn = (reasons: string[], kind?: string): string => mine.filter((p) => p.endReason !== undefined && reasons.includes(p.endReason) && p.to !== undefined && (kind === undefined || p.kind === kind)).map((p) => day(p.to as string)).sort().at(-1) ?? "";
    const done = progress.steps.filter((s) => s.kind === "phase" && s.done);
    const phases = progress.steps.filter((s) => s.kind === "phase");
    const base = phases.length > 0 ? phases : progress.steps.filter((s) => s.id !== "resubmit");
    const doneAt = (id: string): string => day(progress.steps.find((s) => s.id === id && s.done)?.doneAt ?? "");
    const perUnit = first.lineTotal ?? first.amount * Math.max(1, first.quantity);
    out.push({
      key: asg.key, donorId: first.supporterId, donorName: first.supporterName, itemId: first.itemId, benefit: first.itemName,
      workflow: fw, type: fw ? typeForFramework(a.outcomeTypes, fw.id) : undefined,
      amount: `${first.currency ? first.currency + " " : ""}${num(perUnit)}${first.subscriptionId !== "" ? " a month" : ""}`.trim(), // Rule: a recurring gift is read as monthly, the plans OUTCOMES holds today
      since: dmy(day(first.paidDate)),
      project: a.giftProjects.find((p) => p.id === asg.giftProjectId)?.name ?? first.projectName ?? "",
      partner: a.partners.find((p) => p.id === asg.partnerId)?.name ?? "",
      beneficiaryFirst: person ? firstWord(person.name) : "", outcomeRef: outcome?.outcomeRef ?? "",
      progress, progressText: done.length === 0 ? "Your gift has been allocated and the work is under way." : `${list(done.map((s) => s.label))} ${done.length === 1 ? "is" : "are"} done (${done.length} of ${phases.length} phases).`,
      percent: `${base.length === 0 ? 0 : Math.round((100 * base.filter((s) => s.done).length) / base.length)}%`,
      nextDue: dmy(progress.next?.due ?? ""), living: fw ? reportLoopOf(fw) !== null : false, loopDays: stepsFor(fw).loop?.everyDays ?? 0, shared: shared[asg.key] !== undefined,
      behindDays: a.behind[asg.key] ?? 0, allocatedOn: day(live.map((p) => p.at).sort()[0] ?? ""),
      releasedOn: endedOn(["released"]), planCompletedOn: endedOn(["completed"], "beneficiary"), stoppedOn: endedOn(["completed", "cancelled", "released"]), completedOn: doneAt("complete"), lastDoneOn: progress.steps.filter((s) => s.done).map((s) => day(s.doneAt ?? "")).sort().at(-1) ?? "", feedbackOn: doneAt("feedback"),
      asksFeedback: progress.steps.some((s) => s.id === "feedback"),
    });
  }
  return out;
}

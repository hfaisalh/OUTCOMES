/**
 * defaults.ts
 *
 * What it does: picks the starter template a workflow gets when it has made no choice of its own (DECISIONS 351), from what the workflow is. So nobody has to map flows to templates by hand.
 * Who calls it: resolve.ts. Depends on: the workflow rules (modules/02-project-rules/workflows.ts) for what kind of workflow it is, and the library's keys. Pure.
 * Data flow: a workflow (and its outcome type, if it has one) in; the key of a starter for each of the three slots out, or nothing where the workflow does not use that slot.
 *
 * Rules:
 * - Rule (report): a living workflow that repeats its report on a cycle (a sponsorship) gets the Sponsorship progress report. Otherwise an activity or event gets the Activity report. Otherwise a workflow that reports on a cycle before it is done (a livelihood, work in phases) gets the Milestone report. Anything else is delivered once and gets the Delivered once report.
 * - Rule (reminder): only a workflow whose gift is paid again and again (one period at a time) can fall behind, so only it gets the Missed payment reminder. A gift paid once cannot be behind.
 * - Rule (feedback): every workflow gets the Feedback request unless it switched feedback off.
 * - Rule: the choice is made from what the workflow is and does, never from a name, except to tell an activity or event, because that has no setting of its own.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { flagOf, reportLoopOf } from "../02-project-rules/workflows.js";
import type { OutcomeType } from "../05-outcomes/outcome-types.js";

export interface DefaultKeys { report: string; reminder: string | null; feedback: string | null }

// The words that mark an activity or event: it has no setting of its own, so it is told apart by what it is called.
const ACTIVITY = /\b(activity|activities|event|camp|iftar|meal|training|workshop|seminar|clinic)\b/i;

export function defaultTemplatesFor(fw: FrameworkTemplate, type?: OutcomeType): DefaultKeys {
  const called = `${fw.id} ${fw.name} ${fw.unit} ${type?.id ?? ""} ${type?.name ?? ""}`.replace(/[-_]/g, " ");
  const report = reportLoopOf(fw) !== null ? "sponsorship-report" : ACTIVITY.test(called) ? "activity-report" : fw.cycle !== "on_delivery" ? "milestone-report" : "delivered-report";
  return { report, reminder: fw.instalment === "per_period" ? "missed-payment" : null, feedback: flagOf(fw, "feedback") ? "feedback-request" : null };
}

/**
 * record-reports.ts
 *
 * What it does: takes the Report step out for the gifts whose progress report was just marked sent (DECISIONS 352), through the existing Progress request, so Progress keeps all its own rules. progress-link.ts decides which gifts; this takes the step.
 * Who calls it: the server (modules/00-platform/outcomes/outbox.ts) and the demo (app/communications/communications-demo.ts), so both behave the same. Depends on: progress-link.ts, facts.ts and the Progress rules. Pure.
 * Data flow: the records of the organisation, the instructions that just became sent and who and when in; the new list of Progress records and how many steps were taken out.
 *
 * Rule: a step is taken only through applyProgressAction("prg-next"), which refuses anything out of order, so this can never skip, repeat or undo a step.
 */

import { sharedFor } from "../09-allocation/shared-work.js";
import { progressContext } from "../12-progress/context.js";
import { applyProgressAction, type ProgressEntry } from "../12-progress/progress.js";
import { frameworkIdOf, gatherFacts, type GatherInput } from "./facts.js";
import { reportStepKeys } from "./progress-link.js";
import type { Instruction } from "./types.js";

export function recordReportSteps(a: GatherInput, nowSent: Instruction[], by: string, at: string): { progress: ProgressEntry[]; taken: number } {
  let progress = a.progress, taken = 0;
  const frameworkOf = (k: string): string => frameworkIdOf(k, a.workOrders);
  for (const key of reportStepKeys(nowSent, gatherFacts({ ...a, progress }))) {
    const shared = sharedFor({ allocations: a.allocations, frameworks: a.frameworks, frameworkOf, ...(a.itemUnits ? { itemUnits: a.itemUnits } : {}) });
    const ctx = progressContext({ shared, assignments: a.assignments, allocations: a.allocations, frameworkOf, frameworks: a.frameworks, sizeOf: a.batchSize, today: a.today });
    const r = applyProgressAction(ctx, { records: progress }, { action: "prg-next", key }, by, at);
    if (r && "value" in r) { progress = r.value.records; taken++; }
  }
  return { progress, taken };
}

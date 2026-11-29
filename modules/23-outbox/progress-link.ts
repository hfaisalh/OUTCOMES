/**
 * progress-link.ts
 *
 * What it does: decides which gifts' Report step should be recorded in Progress once a progress report is marked sent (DECISIONS 352), so nobody types it twice. It only names the gifts. The step itself is taken by the existing Progress request, which keeps its own rules.
 * Who calls it: the server and the demo, after instructions become sent. Depends on: facts.ts. Pure.
 * Data flow: the instructions that just became sent and the facts of the gifts in; the keys of the gifts whose Report step should be taken out.
 *
 * Rules:
 * - Rule: only a progress report counts. A feedback request does NOT record the Feedback step, because that step means feedback was received, not asked for.
 * - Rule: the step is recorded only when Report is the gift's next step and the report sent is for the round the gift is in. Anything else is left alone, so it can never skip a step, take one out of order, or record an old round again.
 * - Rule: it is idempotent. Once the Report step is taken the next step is another one, so marking the same message sent again records nothing.
 */

import type { GiftFacts } from "./facts.js";
import type { Instruction } from "./types.js";

export function reportStepKeys(sent: Instruction[], facts: GiftFacts[]): string[] {
  const keys: string[] = [];
  for (const i of sent) {
    if (i.kind !== "report" || keys.includes(i.giftKey)) continue;
    const p = facts.find((f) => f.key === i.giftKey)?.progress;
    if (p && p.allocated && p.next?.id === "report" && (i.round ?? 1) === (p.round ?? 1)) keys.push(i.giftKey);
  }
  return keys;
}

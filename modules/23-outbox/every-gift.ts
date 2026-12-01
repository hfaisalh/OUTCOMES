/**
 * every-gift.ts
 *
 * What it does: the payment reminders that the assigned gifts' rules miss (DECISIONS 394, 399): a gift with no partner yet, and a gift paid by the month whose workflow is not a monthly one (a pump in instalments). Made only when the organisation has switched on stalled gifts.
 * Who calls it: build.ts. Depends on: the lateness rule (modules/09-allocation/stalled.ts) and the gift facts type. Pure: no database, no screen.
 * Data flow: the records and today in; one set of facts for each late gift that needs a reminder out.
 *
 * Rules:
 * - Rule: a reminder is due while the gift is late and still within the grace days. A gift already past them gets none, so switching this on never sends old news.
 * - Rule: the facts hold only what a reminder says: the donor's display name, the benefit, the amount and the dates.
 */

import { lateness } from "../09-allocation/stalled.js";
import { dmy, frameworkIdOf, type GatherInput, type GiftFacts } from "./facts.js";

export function lateGifts(a: GatherInput, graceDays: number, covered: Set<string>): GiftFacts[] {
  const out: GiftFacts[] = [];
  for (const [key, days] of Object.entries(lateness(a.workOrders, a.today))) {
    if (days > graceDays || covered.has(key)) continue;
    const mine = a.workOrders.filter((w) => w.subscriptionId === key.slice(4) && w.status !== "excluded").sort((x, y) => x.paidDate.localeCompare(y.paidDate));
    const first = mine[0];
    if (!first) continue;
    const each = first.lineTotal ?? first.amount * Math.max(1, first.quantity);
    out.push({
      key, donorId: first.supporterId, donorName: first.supporterName, itemId: first.itemId, benefit: first.itemName,
      workflow: a.frameworks.find((f) => f.id === frameworkIdOf(key, a.workOrders)), type: undefined,
      amount: `${first.currency ? first.currency + " " : ""}${Number.isInteger(each) ? each : each.toFixed(2)} a month`, since: dmy(first.paidDate.slice(0, 10)),
      project: first.projectName ?? "", partner: "", beneficiaryFirst: "", outcomeRef: "",
      progress: { ongoing: false, steps: [] } as unknown as GiftFacts["progress"], progressText: "", percent: "", nextDue: "", living: false, loopDays: 0, shared: false,
      behindDays: days, allocatedOn: "", releasedOn: "", planCompletedOn: "", stoppedOn: "", completedOn: "", lastDoneOn: "", feedbackOn: "", asksFeedback: false,
    });
  }
  return out;
}

/**
 * health-guide.ts
 *
 * What it does: the "See how it is going" door of the Home page (DECISIONS 359): a short guided read of how delivery is doing, in plain words, one question at a time: how far gifts have travelled, what is late, whether work passes review first time, whether beneficiaries are funded, and how it changes over time. Each step says what a figure means and opens the Dashboard where the full picture is.
 * Who calls it: app/home/home-page.ts. Depends on: the Dashboard's figures (app/dashboard/dashboard-data.ts) and guide-view.ts. Pure: a View in, a guide out.
 * Data flow: every figure comes from the same counts the Dashboard uses, on every draw, so the two never disagree. Nothing is stored.
 *
 * Rules:
 * - Rule: a figure with nothing to measure says so, and is never shown as zero or as good.
 * - Rule: Fine means nothing needs a look in that step; Take a look means there is something the Dashboard can show. Both are said in words as well as marked.
 * - Rule: the first step is Fine from a fulfilment score of 50% and over, and Take a look under it or with nothing to measure yet; the number is advice only.
 * - Rule: this explains; it never changes anything.
 */

import { dashboardData, type DashData } from "../dashboard/dashboard-data";
import type { View } from "../shared/pages";
import type { Guide } from "./guide-view";
import type { GuideStep } from "./setup-steps";

// Rule: advice only. A score under this is worth a look; the Dashboard shows which stage holds it back.
const FINE_SCORE = 50;
const plural = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;

export function healthSteps(v: View, d: DashData = dashboardData(v)): GuideStep[] {
  const c = d.counts, measured = d.stages.filter((s) => s.pct !== null).length, late = c.lateAnswers + c.lateDelivery;
  const weakest = d.stages.filter((s) => s.pct !== null).sort((a, b) => (a.pct as number) - (b.pct as number))[0];
  return [
    { id: "h-score", title: "How far gifts have travelled", page: "dashboard", open: "Open the Dashboard", done: d.score !== null && d.score >= FINE_SCORE,
      found: d.score === null ? "Nothing to measure yet: no gift has reached a stage." : `The fulfilment score is ${d.score}%, from ${plural(measured, "stage", "stages")} with something to measure.${weakest ? ` The weakest is ${weakest.title} at ${weakest.pct}%.` : ""}`,
      why: "Every gift travels the same road: paid, assigned, confirmed, allocated, delivered, reviewed, complete. The fulfilment score is the average of how far gifts have got along each stage that has something to measure.",
      todo: ["Open the Dashboard and look at the journey across the top.", "Click a stage to see the gifts behind it.", "The weakest stage is where gifts are stuck."] },
    { id: "h-late", title: "What is late", page: "dashboard", open: "Open the Dashboard", done: late === 0,
      found: late === 0 ? "Nothing is late." : `${plural(c.lateAnswers, "answer is", "answers are")} late and ${plural(c.lateDelivery, "delivery is", "deliveries are")} late.`,
      why: "A gift is late when a partner has not answered in its days, or a phase is past its due day. Late is advice: nothing moves by itself, so it is for a person to chase.",
      todo: ["Open Work today to act on what is late.", "On the Dashboard, the age against stage chart shows old gifts that have not moved.", "A gift older than its benefit's days to fulfil is in the red."] },
    { id: "h-quality", title: "Does the work pass first time", page: "progress", open: "Open Progress", done: d.review.sentBack === 0,
      found: d.review.reviewed + d.review.rejections === 0 ? "No work has been reviewed yet." : `${plural(d.review.reviewed, "piece of work has", "pieces of work have")} passed review, ${plural(d.review.rejections, "rejection was", "rejections were")} made, and ${d.review.sentBack} ${d.review.sentBack === 1 ? "is" : "are"} with a partner after a rejection.`,
      why: "When the organisation reviews a partner's work it either passes or is sent back with a reason. A partner whose work passes first time is doing well. Many rejections point to unclear instructions or a partner that needs help.",
      todo: ["Open Progress and look at the work sent back.", "Read the reasons: the same reason again and again is a pattern.", "Partners see their own score on their dashboard."] },
    { id: "h-people", title: "Are beneficiaries funded", page: "beneficiaries", open: "Open Beneficiaries", done: d.unfunded === 0 && d.waiting === 0,
      found: d.beneficiaries === 0 ? "No beneficiary is registered yet." : `${plural(d.fully, "beneficiary is", "beneficiaries are")} fully funded, ${d.partlyFunded} partly, ${d.unfunded} not yet; ${d.waiting} ${d.waiting === 1 ? "is" : "are"} waiting for a place.`,
      why: "Gifts fund beneficiaries. A beneficiary who is not funded, or who is waiting for a place, is where donors' money has not reached yet. This shows the balance between gifts and the people who receive.",
      todo: ["Open the Dashboard's funding split to see who is not funded.", "A beneficiary with missing details cannot be enrolled: complete their record.", "Add places to a cluster that has a long waiting list."] },
    { id: "h-time", title: "Is it getting better", page: "dashboard", open: "Open the Dashboard", done: true,
      found: "The Dashboard shows the last twelve months, month by month.",
      why: "One figure for today does not say whether things are improving. The trends show the fulfilment score at the end of each month, the median days between steps, and what has got better.",
      todo: ["Open the Dashboard and its Trends.", "Choose a benefit or a partner to narrow it down.", "A speed is the median, so one very slow gift does not hide a good month."] },
  ];
}

export const healthGuide = (v: View, d?: DashData): Guide => {
  const steps = healthSteps(v, d), look = steps.filter((s) => !s.done).length;
  return { id: "health", title: "See how it is going", lead: "How delivery is doing, one question at a time. Each step explains the figure and opens the Dashboard for the full picture.", steps, doneWord: "Fine", openWord: "Take a look",
    summary: () => (look === 0 ? "Nothing needs a look" : `${plural(look, "step needs", "steps need")} a look`), finished: "" };
};

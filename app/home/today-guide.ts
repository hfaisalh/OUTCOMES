/**
 * today-guide.ts
 *
 * What it does: the "Work today" door of the Home page (DECISIONS 359): the things that need a person today, in the order a gift travels, each with how many there are, what to do and a button to the page where it is done. A step is Clear when there is nothing for a person to do there.
 * Who calls it: app/home/home-page.ts. Depends on: the Dashboard's reading of the data (app/dashboard/dashboard-data.ts), the release count, the waiting messages (modules/23-outbox/waiting.ts) and guide-view.ts. Pure: a View in, a guide out.
 * Data flow: counts come from what the screens already hold, on every draw. Nothing is stored and nothing moves by itself: this only tells a person where to look.
 *
 * Rules:
 * - Rule: a step counts only what a person must act on. A gift waiting for a partner to answer is not a person's job until it is late.
 * - Rule: the guide opens on the first step with something to do, so the top of the list is always the next thing to do.
 * - Rule: the steps about releases and messages are there only where the person can act on them (the feature is on and there is something to approve or send).
 */

import { amendmentNote, statusOf } from "../../modules/29-proposals/status";
import { featureOn } from "../../modules/20-platform/features";
import { waitingCount } from "../../modules/23-outbox/waiting";
import { governanceTodo } from "../../modules/36-governance/todo";
import { dashboardData, type DashData } from "../dashboard/dashboard-data";
import { releaseCount } from "../allocation/release-approvals";
import type { View } from "../shared/pages";
import type { Guide } from "./guide-view";
import type { GuideStep } from "./setup-steps";

const plural = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;
const step = (id: string, title: string, page: string, open: string, count: number, found: [string, string], why: string, todo: string[]): GuideStep =>
  ({ id, title, page, open, done: count === 0, found: count === 0 ? found[0] : found[1], why, todo, badge: count > 0 ? String(count) : "" });

export function todaySteps(v: View, d: DashData = dashboardData(v)): GuideStep[] {
  const c = d.counts, today = v.today ?? new Date().toISOString().slice(0, 10);
  const unassigned = Math.max(0, c.gifts - c.assigned), toAllocate = Math.max(0, c.confirmed - c.allocated), waiting = Math.max(0, c.assigned - c.confirmed);
  const steps: GuideStep[] = [
    step("t-look", "Gifts that need a look", "attention", "Open Needs attention", d.needAttention, ["Nothing needs a look.", `${plural(d.needAttention, "gift needs", "gifts need")} a look: not matched to a workflow, held for review, or flagged.`],
      "A gift that cannot be routed, or that came in with something odd, stops here until a person decides. Nothing else can move it.",
      ["Open Needs attention and work down the list.", "Match a gift to a workflow, or exclude it on purpose.", "Held gifts return to the journey once you decide."]),
    step("t-assign", "Gifts to assign", "assignment", "Open Assignment", unassigned, ["Every gift has a partner.", `${plural(unassigned, "gift has", "gifts have")} no partner yet.`],
      "A gift waits here until it is handed to a partner with room. A workflow set to assign by itself does this on its own, so you only see what it could not place.",
      ["Open Assignment and review the suggestions.", "Confirm the good ones and change the rest.", "A partner with no room, or not approved, will not be suggested."]),
    step("t-answers", "Partners late to answer", "confirmation", "Open Confirmation", c.lateAnswers, [waiting > 0 ? `${plural(waiting, "gift is", "gifts are")} waiting for a partner, none late.` : "No answer is waiting.", `${plural(c.lateAnswers, "answer is", "answers are")} late, and ${waiting} in all wait for a partner.`],
      "A partner has a set number of days to accept or refuse a gift. When the days pass, the gift is late and a person should chase it or move it to another partner.",
      ["Open Confirmation and look at the late answers first.", "Send a reminder, or answer for the partner if they asked you to.", "Move a gift on if the partner will not answer."]),
    step("t-allocate", "Gifts to allocate", "allocate", "Open Allocate", toAllocate, ["Every confirmed gift is allocated.", `${plural(toAllocate, "confirmed gift is", "confirmed gifts are")} waiting to be allocated.`],
      "Allocate gives a confirmed gift its beneficiary or its outcome, so the donor's gift is tied to something real. It follows the order you set, or you can drag a gift to a place.",
      ["Open Allocate and accept the suggested places.", "Drag a gift to a different beneficiary if the suggestion is wrong.", "A gift with no place free waits until one opens."]),
    step("t-review", "Work to review", "progress", "Open Progress", d.review.under, ["Nothing is waiting for your review.", `${plural(d.review.under, "piece of work is", "pieces of work are")} waiting for the organisation to review.`],
      "When a partner finishes its phases, the organisation checks the work before the donor is told. Pass it, or send it back with the reason, and the partner sees why.",
      ["Open Progress and the work waiting for review.", "Pass it, or reject it with a short reason.", "A rejected piece of work goes back to the partner."]),
    step("t-late", "Deliveries running late", "progress", "Open Progress", c.lateDelivery, [d.review.sentBack > 0 ? `${plural(d.review.sentBack, "piece of work is", "pieces of work are")} with the partner after a review, none late.` : "No delivery is late.", `${plural(c.lateDelivery, "delivery is", "deliveries are")} past a due day.`],
      "Each phase has a due day. Past it, the delivery is late. This is advice only: nothing moves by itself, so a person decides whether to chase, wait or move it.",
      ["Open Progress and sort by the days late.", "Chase the partner, or note why it is delayed.", "Late work is shown to the partner on their own dashboard too."]),
  ];
  const releases = releaseCount(v);
  steps.push(step("t-release", "Releases to approve", "allocate", "Open Allocate", releases, ["No release is waiting for you.", `${plural(releases, "place is", "places are")} waiting for a manager to say whether to release it, after missed payments.`],
    "When a sponsor has missed payments for too long, a place is held for them. A manager decides whether to release it to someone else or keep waiting.",
    ["Open Allocate, then its Releases tab, and read each case.", "Release the place, or keep it waiting a while.", "Your choice and your name are kept on the gift's History."]));
  if (featureOn(v.features, "outbox")) {
    const queued = waitingCount(v.outbox, today);
    steps.push(step("t-tell", "Messages to send to donors", "communications", "Open Communications", queued, ["No message is waiting.", `${plural(queued, "message is", "messages are")} waiting to be sent to donors.`],
      "AMAL Platform makes the message for each thing a donor should hear, such as a progress report or a payment reminder. A message waits here until it is sent.",
      ["Open Communications and build today's instructions.", "Download the file for your mailing tool, or send by email.", "Upload the results so each message shows Sent."]));
  }
  // Rule (DECISIONS 427): proposals that wait for MWF, not for the funder: declined and to put right, partners still to choose, or an amendment not sent yet.
  if (featureOn(v.features, "proposals")) {
    const mine = (v.proposals?.records ?? []).filter((p) => { const s = statusOf(p); return s === "declined" || s === "choosing-partners" || (amendmentNote(p).endsWith("in draft") && !p.closeOut); }).length;
    steps.push(step("t-proposals", "Proposals waiting for you", "proposals", "Open Proposals", mine, ["No proposal is waiting for you.", `${plural(mine, "proposal needs", "proposals need")} you: declined by the funder, partners to choose, or an amendment to send.`],
      "A funder's proposal moves on when the organisation does its part: putting right what the funder declined, choosing a partner for each line, or sending an amendment for approval.",
      ["Open Proposals and look at the Next column.", "Open a proposal and follow its Overview."]));
  }
  // Rule (DECISIONS 515): what was started in Governance and now needs a person: a profile to confirm, a file that ran out, a mandate to sign.
  if (featureOn(v.features, "governance") && v.governance) {
    const t = governanceTodo(v.governance, today);
    steps.push(step("t-governance", "Governance to keep current", t.page, "Open Governance", t.count, ["Governance is up to date.", t.words],
      "Your standing profile and the due diligence files stand for a set time, and a mandate waits until it has its signatures. Kept current, they are ready whenever a funder or a partner asks.",
      ["Open Governance.", "Sign a mandate or an MoU that waits, if you are a signatory.", "Renew an MoU that is due or expired.", "Review a due diligence file that is due or lapsed.", "Confirm your profile as current once it is right."]));
  }
  return steps;
}

export const todayGuide = (v: View, d?: DashData): Guide => {
  const steps = todaySteps(v, d), todo = steps.filter((s) => !s.done).length;
  return { id: "today", title: "Work today", lead: "What needs a person, in the order a gift travels. The first step with something to do opens first.", steps, doneWord: "Clear", openWord: "Needs you",
    summary: () => (todo === 0 ? "Nothing needs you right now" : `${plural(todo, "thing needs", "things need")} you`), finished: "Nothing needs you right now. Check the Dashboard to see how it is going." };
};

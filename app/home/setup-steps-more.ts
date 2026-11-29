/**
 * setup-steps-more.ts
 *
 * What it does: the steps of the setup guide that were added after the first eight (DECISIONS 359): inviting the team, and the three about telling donors (write the reports, say who they come from, send them). They are shown only where the feature behind them is switched on.
 * Who calls it: app/home/setup-steps.ts, which puts them in order among the first eight. Depends on: the View, the feature switches and the GuideStep shape. Pure: a View in, steps out.
 * Data flow: a step is done when the work is really there (a second account, a template, a sender and a rule, a message sent or downloaded), so nothing is stored and a step un-ticks if the work is removed.
 */

import { featureOn } from "../../modules/20-platform/features";
import type { View } from "../shared/pages";
import type { GuideStep } from "./setup-steps";

const n = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;

// Inviting people comes right after the gifts, because the people who do the work need their own sign-in and role.
export function teamStep(v: View): GuideStep[] {
  if (!featureOn(v.features, "users")) return [];
  const people = (v.logins ?? []).filter((l) => l.active !== false).length;
  return [{
    id: "team", title: "Invite your team", page: "users", open: "Open Users", done: people > 1, found: people > 1 ? `${n(people, "person has", "people have")} an account.` : "Only you have an account so far.",
    why: "Each person who works in OUTCOMES, and each partner who answers in it, signs in with their own account and a role. The role decides which pages they see, so a partner sees only its own gifts and never a donor's details.",
    todo: ["Add each person, choose their role, and give a partner's contact the partner role.", "They get a temporary password and choose their own the first time.", "Switch an account off when someone leaves: nothing else changes."],
  }];
}

// The three steps about telling donors, in the order the work is done.
export function donorSteps(v: View): GuideStep[] {
  const out: GuideStep[] = [];
  const templates = v.templates?.records.length ?? 0;
  if (featureOn(v.features, "templates")) out.push({
    id: "templates", title: "Write the donor reports", page: "templates", open: "Open Templates", done: templates > 0, found: templates ? `${n(templates, "template", "templates")}.` : "No template yet.",
    why: "A template is the email a donor receives: a progress report, a payment reminder, a request for feedback. Paste email HTML from any tool, or load the starter set, and each workflow finds its own report, reminder and feedback template.",
    todo: ["Choose Load the starter set, or paste your own HTML.", "Press Preview to see it as a donor will, on a desktop and a phone.", "On a workflow, check which template it uses for its report, reminder and feedback."],
  });
  const box = v.outbox;
  if (featureOn(v.features, "outbox")) {
    const senders = box?.senders?.length ?? 0, rules = box?.rules?.length ?? 0;
    const used = (box?.records ?? []).filter((i) => i.status === "exported" || i.status === "sent").length;
    out.push({
      id: "senders", title: "Say who messages come from", page: "communications", open: "Open Communications", done: senders > 0 && rules > 0, found: senders ? `${n(senders, "sender", "senders")}, ${n(rules, "rule", "rules")}.` : "No sender yet.",
      why: "Donors should hear from an address they know. Register the addresses you send from, then write a rule for each kind of message to say which one it uses, who it replies to and who it goes to.",
      todo: ["Add a sender: its address and the name a donor sees.", "Add a rule for each kind of message, with the sender and the reply-to.", "Tick Confirmed once your mailing tool or CRM allows that address to send."],
    }, {
      id: "tell", title: "Tell donors", page: "communications", open: "Open Communications", done: used > 0, found: used ? `${n(used, "message has", "messages have")} gone out.` : "No message has gone out yet.",
      why: "OUTCOMES makes one message for each thing a donor should hear, with a private link to their report. It keeps track of what is waiting and what was sent. You send them from your mailing tool or CRM, and bring the results back.",
      todo: ["Press Build today's instructions to make the messages that are due.", "Download the file, load it into your mailing tool and send (or press Send by email, once Email sending is set up under Communications).", "Upload the results, so each message shows Sent and the Report step is recorded."],
    });
  }
  return out;
}

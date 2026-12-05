/**
 * setup-steps-more.ts
 *
 * What it does: the steps of the setup guide that sit behind a feature switch (DECISIONS 359, 451, 452): the organisation's own profile, roles and the team, funders, and the three about telling donors (write the reports, say who they come from, send them). Each is shown only where its feature is switched on.
 * Who calls it: app/home/setup-steps.ts, which puts them in order. Depends on: the View, the feature switches and the GuideStep shape. Pure: a View in, steps out.
 * Data flow: a step is done when the work is really there (a second account, a funder, a template, a sender and a rule, a message sent or downloaded), so nothing is stored and a step un-ticks if the work is removed.
 */

import { featureOn } from "../../modules/20-platform/features";
import { profileGaps } from "../../modules/32-org-profile/profile";
import type { View } from "../shared/pages";
import { PHASES, type GuideStep } from "./setup-steps";

const n = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;

// Rule (DECISIONS 452): the organisation's own profile is the very first step. It is saved, so it is only for an organisation that is signed in.
export function profileStep(v: View): GuideStep[] {
  if (!v.live) return [];
  const gaps = profileGaps(v.orgName, v.orgProfile);
  return [{
    id: "profile", phase: PHASES.start, title: "Tell us about your organisation", page: "settings", open: "Open Organisation", done: gaps.length === 0, found: gaps.length === 0 ? `${v.orgName}, ${v.orgProfile?.country}, working in ${v.orgProfile?.currency}.` : `Still needed: ${gaps.join(", ")}.`,
    why: "Start with who you are. Your name is shown on every screen and on the reports your donors receive, and your country and main currency are used when prices and amounts are shown. It takes two minutes.",
    ready: "Your registration number, a small logo picture, and the email address your donor care team shares.",
    todo: ["Open Organisation. The Profile card is at the top.", "Fill in the name people know you by, your country and your main currency. These three are needed.", "Add the rest when you have it: legal name, registration number, website, donor care contact and a logo.", "Press Save profile."],
    words: [["Organisation", "your charity or team, with its own people, settings and data in Amal Platform"], ["Donor care", "the team a donor contacts with a question"]],
  }];
}

// Roles and people come first, because the people who do the setup need their own sign-in.
export function teamStep(v: View): GuideStep[] {
  if (!featureOn(v.features, "users")) return [];
  const people = (v.logins ?? []).filter((l) => l.active !== false).length;
  return [{
    id: "team", phase: PHASES.start, title: "Make your roles and invite your team", page: "users", open: "Open Users", done: people > 1, found: people > 1 ? `${n(people, "person has", "people have")} an account.` : "Only you have an account so far.",
    why: "Each person who works in Amal Platform signs in with their own account and a role. A role is yours to name: it says what a person can see and change in each area of the work. The only role you start with is the Administrator, which is you. Make a role for each kind of work your people do, then invite them.",
    ready: "The names and email addresses of the people who will use Amal Platform, and what each one does.",
    todo: ["Open the Roles tab and press Add a role. Name it in your own words, such as Programme officer.", "Choose a starting point: what kind of work the person does, or how much they may do. It fills in the eight areas of the work.", "Check the role that opens and change any area: None, View, Edit or Delete.", "Then press Add a person: their name, email, role and a temporary password.", "Send them the invitation from your own email. They choose their own password the first time they sign in.", "Partners and funders get their accounts later, from their own windows.", "Switch an account off when someone leaves: nothing else changes."],
    words: [["Role", "a named set of what a person may see and change"], ["Area", "one of the eight parts of the work, each set to None, View, Edit or Delete"], ["Starting point", "a ready-filled role for one kind of work, which you then adjust"], ["Administrator", "the one role every organisation has: it holds everything and cannot be changed"]],
  }];
}

// Funders come after the partners and beneficiaries their proposals will name.
export function funderStep(v: View): GuideStep[] {
  if (!featureOn(v.features, "proposals")) return [];
  const funders = v.proposals?.funders.length ?? 0;
  return [{
    id: "funders", phase: PHASES.people, title: "Add your funders", page: "proposals", open: "Open Proposals", done: funders > 0, found: funders ? `${n(funders, "funder", "funders")}.` : "No funder yet.",
    why: "A funder is an organisation that pays for work in bulk, by agreement, instead of through a donation page: a sister charity, a trust, a company. Each has a price list and proposals, and its payments release the work. Skip this step if all your gifts come from individual donors.",
    ready: "Each funder's name, the prices you have agreed, and how they pay: all at once or in stages.",
    todo: ["Add each funder and its price list.", "Write a proposal with what they are paying for and the payment terms.", "Give the funder's contact an account, so they can follow their own work."],
    words: [["Funder", "an organisation that pays for work in bulk, by agreement"], ["Proposal", "what a funder has agreed to pay for, at what price, on what terms"]],
  }];
}

// The three steps about telling donors, in the order the work is done.
export function donorSteps(v: View): GuideStep[] {
  const out: GuideStep[] = [];
  const templates = v.templates?.records.length ?? 0;
  if (featureOn(v.features, "templates")) out.push({
    id: "templates", phase: PHASES.donors, title: "Write the donor reports", page: "templates", open: "Open Templates", done: templates > 0, found: templates ? `${n(templates, "template", "templates")}.` : "No template yet.",
    why: "A template is the email a donor receives: a progress report, a payment reminder, a request for feedback. Paste email HTML from any tool, or load the starter set, and each workflow finds its own report, reminder and feedback template.",
    todo: ["Choose Load the starter set, or paste your own HTML.", "Press Preview to see it as a donor will, on a desktop and a phone.", "On a workflow, check which template it uses for its report, reminder and feedback."],
  });
  const box = v.outbox;
  if (featureOn(v.features, "outbox")) {
    const senders = box?.senders?.length ?? 0, rules = box?.rules?.length ?? 0;
    const used = (box?.records ?? []).filter((i) => i.status === "exported" || i.status === "sent").length;
    out.push({
      id: "senders", phase: PHASES.donors, title: "Say who messages come from", page: "communications", open: "Open Communications", done: senders > 0 && rules > 0, found: senders ? `${n(senders, "sender", "senders")}, ${n(rules, "rule", "rules")}.` : "No sender yet.",
      why: "Donors should hear from an address they know. Register the addresses you send from, then write a rule for each kind of message to say which one it uses, who it replies to and who it goes to.",
      todo: ["Add a sender: its address and the name a donor sees.", "Add a rule for each kind of message, with the sender and the reply-to.", "Tick Confirmed once your mailing tool or CRM allows that address to send."],
    }, {
      id: "tell", phase: PHASES.live, title: "Tell donors", page: "communications", open: "Open Communications", done: used > 0, found: used ? `${n(used, "message has", "messages have")} gone out.` : "No message has gone out yet.",
      why: "Amal Platform makes one message for each thing a donor should hear, with a private link to their report. It keeps track of what is waiting and what was sent. You send them from your mailing tool or CRM, and bring the results back.",
      todo: ["Press Build today's instructions to make the messages that are due.", "Download the file, load it into your mailing tool and send (or press Send by email, once Email sending is set up under Communications).", "Upload the results, so each message shows Sent and the Report step is recorded."],
    });
  }
  return out;
}

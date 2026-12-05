/**
 * setup-steps.ts
 *
 * What it does: the steps of the setup guide (DECISIONS 328, 359, 451), written for a person who has never seen OUTCOMES: from an empty organisation to gifts reaching beneficiaries and donors hearing back.
 * Each step says why it matters, what to have ready, what to do, the words it uses, how we know it is done, and the page where it is done.
 * Who calls it: app/home/setup-guide.ts and app/home/home-page.ts (the progress on the door). Depends on: the View, and setup-steps-more.ts for the steps behind a feature switch.
 * Data flow: pure, a View in and the steps out. Nothing is stored: a step is done when the work is really there, and is undone if it is removed.
 *
 * Rules:
 * - Rule (DECISIONS 451): everything that can be set up without gifts comes first, and bringing gifts in comes last, so a new organisation is ready before its first gift arrives.
 * - Rule (DECISIONS 451): a step is ticked by what is set up, never by gifts, except the steps that are about gifts.
 */

import { assignOf } from "../../modules/02-project-rules/workflows";
import type { View } from "../shared/pages";
import { donorSteps, funderStep, profileStep, teamStep } from "./setup-steps-more";

// --- The shape of a step ---
export interface GuideStep {
  id: string;
  title: string;
  why: string; // why it matters, one short paragraph
  todo: string[]; // what the person does, in a few lines
  page: string; // the page where it is done
  open: string; // the label of the button that goes there
  done: boolean;
  found: string; // what is in the system now, in words
  badge?: string; // a short count shown beside the title in the rail, such as 4 (Work today)
  phase?: string; // the part of the setup this step belongs to, shown as a heading in the rail
  ready?: string; // what to have to hand before starting
  words?: [string, string][]; // the words this step uses, each with its meaning
}

export const PHASES = { start: "Start", deliver: "What you deliver", people: "Who delivers and who receives", donors: "Telling donors", live: "Go live" } as const;
const n = (x: number, one: string, many: string): string => `${x} ${x === 1 ? one : many}`;

// --- What you deliver: items, workflows, benefits ---
function deliverSteps(v: View): GuideStep[] {
  const fws = v.frameworks ?? [];
  const items = v.flaggedItems ?? [];
  const own = Object.keys(v.itemFramework ?? {}).length;
  const matched = v.workOrders.filter((w) => (w.categoryId ?? "") !== "").length;
  const typed = Object.keys(v.itemKinds ?? {}).length;
  return [
    { id: "items", phase: PHASES.deliver, title: "List what donors can give", page: "data-files", open: "Open Upload files", done: items.length > 0, found: items.length ? `${n(items.length, "item needs", "items need")} feedback.` : "No items yet.",
      why: "Amal Platform works on the items a donor can choose that need something delivered and reported back, such as a sponsorship or a water pump. It needs that list before anything else can be set up. A general donation needs no report, so it is left out.",
      ready: "The catalogue of items from your CRM or website, as a CSV file. It needs three columns: Item SKU, Item and Feedback type.",
      todo: ["Open Upload files and choose your Catalogue items file on its own.", "Press Load. The items marked Feedback report are kept, with their code and name only.", "No gifts are needed yet. This works whether you upload gift files later or Amal Platform reads your CRM directly."],
      words: [["Item", "one thing a donor can choose to give"], ["Feedback", "the report a donor is owed after their gift is delivered"]] },
    { id: "workflows", phase: PHASES.deliver, title: "Say how each item is delivered", page: "workflows", open: "Open Workflows", done: fws.length > 0 && (own > 0 || matched > 0), found: fws.length ? `${n(fws.length, "workflow", "workflows")}, ${n(own, "item has", "items have")} one chosen.` : "No workflow yet.",
      why: "A workflow is the road a gift travels after it is paid: who it is given to, how long they have to answer, what they deliver, whether you check it, and how the donor hears back. You do not write these from nothing: a standard set is ready to add.",
      ready: "A rough idea of how each kind of work is done today, such as how often a sponsored child's report is sent.",
      todo: ["Choose Add the standard workflows.", "Match each item to a workflow. Amal Platform suggests one from the item's name.", "Open a workflow to see its flow chart and set its days and decisions.", "For a sponsorship, set how often its report repeats and for how long."],
      words: [["Workflow", "the steps a gift goes through, from paid to reported"], ["Outcome", "something built or delivered that is not a person, such as a pump or a house"]] },
    { id: "benefits", phase: PHASES.deliver, title: "Describe each benefit", page: "benefits", open: "Open Benefits", done: typed > 0, found: typed ? `${n(typed, "benefit has", "benefits have")} a type chosen.` : "No type chosen yet.",
      why: "A benefit is what an item delivers. Its type says who or what receives it: a person, a build, a distribution. The type decides what is recorded and whether the beneficiary or the gift comes first.",
      todo: ["Check the type suggested for each item and choose it, or change it.", "Set the days to fulfil where a benefit differs from the usual 90.", "A benefit shows Ready once it has a workflow, a type and a partner. The partner comes in a later step."],
      words: [["Benefit", "what a gift item delivers"], ["Type", "who or what receives it: a person, a build, a distribution, an activity"]] },
  ];
}

// --- Who delivers and who receives: partners, projects, beneficiaries ---
function peopleSteps(v: View): GuideStep[] {
  const gps = v.giftProjects ?? [];
  const partners = v.projects ?? [];
  const people = v.beneficiaries?.records.length ?? 0;
  return [
    { id: "partners", phase: PHASES.people, title: "Add your delivery partners", page: "partners", open: "Open Partners", done: partners.length > 0, found: partners.length ? `${n(partners.length, "partner", "partners")}.` : "No partner yet.",
      why: "A partner is whoever does the work: an institute, a charity, a contractor, or your own field office. A gift can only be given to a partner that is active, approved, and delivers that benefit with room to spare.",
      ready: "For each partner: its name, what it delivers, how many it can take on at once, and what each one costs.",
      todo: ["Add each partner and the benefits it delivers.", "Set its capacity for each benefit and its batch size.", "Record its due diligence, so it can be approved.", "If a partner runs its own Amal Platform, switch on Super partner in its window."],
      words: [["Partner", "the organisation or team that delivers on the ground"], ["Capacity", "how many a partner can take on at one time"], ["Super partner", "a partner that runs its own organisation in Amal Platform"]] },
    { id: "projects", phase: PHASES.people, title: "Set up your projects", page: "projects", open: "Open Projects", done: gps.some((g) => g.partnerIds.length > 0), found: gps.length ? `${n(gps.length, "project", "projects")}, ${n(gps.filter((g) => g.partnerIds.length > 0).length, "has a partner", "have partners")}.` : "No project yet.",
      why: "A project is what a donor chooses to support, such as an orphan home or a water programme. Say which partners deliver it, and set up its clusters: the homes, classes or villages where beneficiaries are.",
      ready: "The names of your projects, and the homes, schools or areas inside each one with the number of places.",
      todo: ["Add a project, or open one, and choose its benefits and its partners.", "Add its clusters, and say how many places each has.", "Switch on Enrol automatically if beneficiaries should fill places as they become ready."],
      words: [["Project", "what a donor chooses to support"], ["Cluster", "a home, class or village inside a project, with a number of places"]] },
    { id: "beneficiaries", phase: PHASES.people, title: "Add beneficiaries", page: "beneficiaries", open: "Open Beneficiaries", done: people > 0, found: people ? `${n(people, "beneficiary", "beneficiaries")} in the register.` : "No beneficiary yet.",
      why: "These are the people who receive. A beneficiary joins the waiting list when their record is complete, then fills a place as one opens. Partners can add their own, or you can. Skip this step if you only deliver things that are built or distributed.",
      ready: "A list of the people, with date of birth, guardian and ID. A CSV file is quickest.",
      todo: ["Add beneficiaries one by one, or from a CSV file, or let partners add them.", "Complete each record: date of birth, guardian and ID.", "Check the places on the map, so each is in the right area."],
      words: [["Beneficiary", "a person who receives"], ["Register", "the list of all beneficiaries"], ["Enrolled", "placed in a cluster and ready to be matched to a gift"]] },
  ];
}

// --- Go live: rules, gifts and the first journey ---
function liveSteps(v: View): GuideStep[] {
  const fws = v.frameworks ?? [];
  const auto = fws.filter((f) => assignOf(f, undefined) === "auto").length;
  const assigned = v.assignments?.records.length ?? 0;
  const allocated = (v.allocations?.records ?? []).filter((r) => r.to === undefined).length;
  return [
    { id: "rules", phase: PHASES.live, title: "Decide what happens by itself", page: "rules", open: "Open Rules", done: auto > 0 || Object.keys(v.autoRules ?? {}).length > 0, found: auto ? `${n(auto, "workflow assigns", "workflows assign")} gifts by itself.` : "Nothing is automatic yet.",
      why: "The Rules page lists every rule Amal Platform follows, in the order a gift travels, with its settings beside it. This is where you decide how much it does without a person: giving gifts to partners, reminders, and moving gifts nobody answered.",
      todo: ["Read the rules in order and change what does not suit you.", "Decide which workflows assign gifts automatically.", "Choose the reminders, and whether it runs by itself once a day.", "Unsure? Leave everything manual for the first weeks, then switch things on one at a time."] },
    { id: "gifts", phase: PHASES.live, title: "Bring gifts in", page: "data-feed", open: "Open the CRM connection", done: v.workOrders.length > 0, found: v.workOrders.length ? `${n(v.workOrders.length, "gift line is", "gift lines are")} in.` : "No gifts yet.",
      why: "Now the gifts. Amal Platform reads the gifts that need feedback from your CRM, or from its export files, and keeps its own copy to work on. It never changes the CRM, and it never manages money.",
      ready: "Either your CRM connection details, or its export files: donation lines, catalogue items and recurring plans.",
      todo: ["Connect the CRM, or open Upload files and add its exports.", "Check the Audit page: it shows what arrived and what was left out.", "Gifts that do not need feedback are left out on purpose."],
      words: [["Gift", "one donation line that needs something delivered and reported back"], ["Plan", "a gift paid in instalments or every month"]] },
    { id: "try", phase: PHASES.live, title: "Follow one gift to the end", page: "assignment", open: "Open Assignment", done: assigned > 0 && allocated > 0, found: assigned ? `${n(assigned, "gift is", "gifts are")} assigned, ${n(allocated, "is", "are")} allocated.` : "No gift assigned yet.",
      why: "Now a gift can travel. Take one gift through every stage yourself before anyone else starts, so you know what your team and your partners will see.",
      todo: ["On Assignment, give a gift to a partner, or confirm the suggestion.", "On Confirmation, answer for the partner.", "On Allocate, give it a beneficiary or an outcome.", "On Progress, follow the partner's work to Complete.", "Open the gift and its History tab to see everything that happened to it."],
      words: [["Assign", "give a gift to a partner"], ["Confirm", "the partner accepts it"], ["Allocate", "match the gift to a beneficiary or an outcome"], ["Progress", "the work, its review and the report"]] },
  ];
}

// --- The whole guide, in order ---
// Rule (DECISIONS 451, 452): the organisation's own profile and its people first, then what is delivered, who delivers and who receives, how donors are told, and only then the gifts.
export function guideSteps(v: View): GuideStep[] {
  const donors = donorSteps(v);
  const tell = donors.filter((s) => s.id === "tell");
  return [...profileStep(v), ...teamStep(v), ...deliverSteps(v), ...peopleSteps(v), ...funderStep(v), ...donors.filter((s) => s.id !== "tell"), ...liveSteps(v), ...tell];
}

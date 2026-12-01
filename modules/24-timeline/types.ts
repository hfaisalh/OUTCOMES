/**
 * types.ts
 *
 * What it does: the shapes of the timeline (DECISIONS 353): one event is one thing that happened to a gift, a beneficiary or an outcome, in plain words, with when, who, which stage of the journey it belongs to, and what to open to see more. Also the data the timeline is built from.
 * Who calls it: every file in this module, the server's history read (modules/00-platform/outcomes/history.ts), the partner portal and the screens in app/timeline. Depends on: the record types of modules 08, 09, 11, 12, 07 and 23 (types only). Pure: types and small constants only.
 * Data flow: static. The state is handed in by the caller (the screen, or the server for a partner); the timeline is built, never stored.
 *
 * Rules:
 * - Rule: a timeline is built from what the records hold and what the change log says. It never invents an event: an event exists because a record or a log entry says so.
 * - Rule: who sees what is decided by the audience. Staff see everything, including the sponsor's display name and the status of each message. A partner sees only the work on its own gifts and beneficiaries, and never a donor detail or a communication.
 */

import type { Assignment } from "../08-assignment/assignment.js";
import type { Confirmation } from "../11-confirmation/confirmation.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import type { Allocation } from "../09-allocation/allocation.js";
import type { Enrolment } from "../07-beneficiaries/enrolments.js";
import type { Instruction } from "../23-outbox/types.js";

export type Stage = "register" | "gift" | "payment" | "assignment" | "confirmation" | "allocation" | "delivery" | "review" | "report" | "complete" | "feedback" | "communication" | "release" | "renewal";
// In the order of the journey, which is also the order the filter shows them.
export const STAGES: { id: Stage; label: string }[] = [
  { id: "register", label: "Register" }, { id: "gift", label: "Gift" }, { id: "payment", label: "Payments" }, { id: "assignment", label: "Assignment" }, { id: "confirmation", label: "Confirmation" },
  { id: "allocation", label: "Allocation" }, { id: "delivery", label: "Delivery" }, { id: "review", label: "Review" }, { id: "report", label: "Report" },
  { id: "complete", label: "Complete" }, { id: "feedback", label: "Feedback" }, { id: "communication", label: "Communications" }, { id: "release", label: "Release" }, { id: "renewal", label: "Renewal" },
];
export const stageLabel = (s: Stage): string => STAGES.find((x) => x.id === s)?.label ?? s;

export type Audience = "staff" | "partner";
export type Tone = "ok" | "bad" | "info";

// What an event can open: the gift, the beneficiary, the outcome or the partner it is about.
export interface EventLink { kind: "gift" | "beneficiary" | "outcome" | "partner"; id: string }

export interface TimelineEvent {
  id: string; // stable, so the same event is never listed twice
  at: string; // ISO time, or a day when only the day is known
  who: string; // a person's display name, a partner's name, or "the system"; "" when it is not known
  stage: Stage;
  text: string; // plain words
  status: string; // one or two words ("Rejected", "Sent"), "" when there is nothing to add
  tone: Tone;
  link?: EventLink;
  message?: string; // the message this event is about (its instruction ID), so a gift's History can show it (DECISIONS 399)
  source: "record" | "log"; // "log": the record is gone now, and the change log is what remembers it
}

export interface Timeline {
  events: TimelineEvent[]; // newest first
  notes: string[]; // plain lines shown above the list about what the timeline cannot show
}

// A change from the log, cut down to what a timeline needs (summary.ts). The records themselves never leave the server through this.
export interface ChangeSummary {
  at: string; by: string; action: string; section: string; key: string; change: "added" | "removed";
  fields: Record<string, string>;
}

// Everything the timeline is built from. A caller gives what it holds; nothing here is read from a database.
export interface TimelineState {
  workOrders: { key: string; paidDate: string; supporterName: string; itemName: string; subscriptionId: string; instalmentNumber: string; instalmentCount: string }[];
  assignments: Assignment[];
  confirmations: Confirmation[];
  progress: ProgressEntry[];
  allocations: Allocation[];
  enrolments: Enrolment[];
  beneficiaries: { id: string; name: string; registeredOn?: string }[];
  partners: { id: string; name: string }[];
  outbox: Instruction[];
  changes?: ChangeSummary[]; // from the change log. Absent when there is no log to ask (the demo)
  projectNames?: Record<string, string>; // by project (gift project) id
  itemNames?: Record<string, string>; // by benefit id
  stepLabels?: Record<string, string>; // by phase id: the words a workflow gave the step
}

export const emptyTimeline = (): Timeline => ({ events: [], notes: [] });

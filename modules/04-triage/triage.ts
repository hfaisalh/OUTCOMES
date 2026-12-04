/**
 * triage.ts
 *
 * What it does: gathers everything that needs a person into one "Needs attention" list: items not
 * yet in a category, problems found when files were imported, and changes the audit found. A person
 * can mark an entry reviewed. The list is rebuilt from the saved data each time, so an entry
 * disappears by itself when its cause is fixed.
 * Who calls it: the /api/triage endpoint (modules/00-platform/handlers.ts) and the page in demo mode.
 * Depends on: Module 1c types only. Pure functions: no database, no screen.
 *
 * Rules: nothing here changes a work order. Unrouted items are fixed by putting the item in a
 * category, never by marking them reviewed. A reviewed entry stays reviewed, and shows again only
 * if the person reopens it.
 */

import type { SavedPayRules } from "../04b-commitments/pay-rules.js";
import { openContinuations } from "../04b-commitments/continuation.js";
import type { ReviewItem, WorkOrder } from "../01c-crm-connector/work-orders.js";

export type AttentionKind = "by_hand" | "no_longer_paid" | "unrouted" | "import" | "changed" | "no_longer_needs_feedback" | "missing_from_feed" | "messages_waiting" | "continuation";

// One work order shown under an entry, so a person can see exactly which lines it is about (DECISIONS 48). No contact details.
export interface AttentionLine {
  key: string; // the CRM line id
  ref: string; // order reference, may be blank
  paidDate: string;
  supporterName: string;
  supporterId: string;
  itemName: string;
  amount: number;
  instalment: string; // "2 of 12", or "One-off"
  subscriptionId: string;
  status: string;
}

// The most lines listed under one entry. The rest are reached through "Show in Work orders".
export const MAX_LINES = 25;

export interface AttentionItem {
  id: string; // stable, so a reviewed mark sticks across imports
  kind: AttentionKind;
  title: string; // short, plain English
  detail: string; // what happened and what to do
  itemId?: string; // for unrouted entries: the item to put in a category
  itemName?: string;
  count?: number; // how many work orders it affects
  lines?: AttentionLine[]; // the work orders it is about, up to MAX_LINES
  workOrderKey?: string; // when the entry is about one work order: its key, for Show and Exclude
  page?: string; // when the work is done on another page: the page to open (the Communications tab for waiting messages)
  was?: string; // for a change: what was saved
  now?: string; // for a change: what the CRM says now
  continuation?: { oldSub: string; newSub: string; name: string; item: string; oldAmount: number; newAmount: number; currency: string; expected: string; newFirstPaid: string }; // the question whether a new plan carries on an old one (DECISIONS 383)
  status: "open" | "reviewed";
  reviewedAt?: string;
  note?: string;
}

// A person's decision on an entry.
export interface TriageMark {
  at: string; // ISO time
  note: string;
}

export interface TriageInput {
  payRules?: SavedPayRules | undefined; // the numbers for a plan carried on (DECISIONS 395)
  workOrders: WorkOrder[];
  review: ReviewItem[]; // changes held for a person (Module 1c)
  notes: string[]; // problems found while reading or converting the last import
  marks: Record<string, TriageMark>;
  today?: string; // YYYY-MM-DD: with it, plans that may carry on an earlier one are asked about (DECISIONS 383)
  waiting?: number; // messages in the outbox that are due and queued (DECISIONS 353), only given when the outbox is on and the person may change settings
}

const lineOf = (w: WorkOrder): AttentionLine => ({
  key: w.key, ref: w.transactionRef, paidDate: w.paidDate.slice(0, 10), supporterName: w.supporterName, supporterId: w.supporterId, itemName: w.itemName, amount: w.amount,
  instalment: w.instalmentNumber === "" ? "One-off" : `${w.instalmentNumber} of ${w.instalmentCount}`, subscriptionId: w.subscriptionId, status: w.status,
});

// A short stable id for a piece of text, so the same problem keeps the same id.
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const REVIEW_TITLE: Record<ReviewItem["reason"], string> = {
  changed: "Changed in the CRM",
  no_longer_needs_feedback: "No longer needs feedback",
  missing_from_feed: "No longer in the CRM",
  no_longer_paid: "No longer paid in the CRM",
};

export function buildAttention(input: TriageInput): AttentionItem[] {
  const out: AttentionItem[] = [];
  const mark = (id: string) => input.marks[id];

  // Section: items whose work orders are not in a category yet. One entry per item.
  const unrouted = new Map<string, { name: string; count: number; lines: AttentionLine[] }>();
  for (const w of input.workOrders) {
    if (w.status !== "unrouted") continue;
    // Rule (DECISIONS 476): a gift staff marked by hand for feedback is a special request. It is asked about on its own, and never counted as
    // a reason to give its whole item a workflow: the item (often "where most needed") does not owe a report, this one gift does.
    if (w.byHand === true) {
      out.push({ id: `by_hand:${w.key}`, kind: "by_hand", title: `Special request: choose what this gift delivers`, detail: `${w.itemName}, ${w.supporterName}. Staff marked this gift in the CRM as needing a feedback report, although its item does not ask for one. Open the gift and choose its benefit. The item itself needs no workflow.`, status: "open", workOrderKey: w.key, lines: [lineOf(w)] });
      continue;
    }
    const e = unrouted.get(w.itemId) ?? { name: w.itemName, count: 0, lines: [] as AttentionLine[] };
    e.count++;
    if (e.lines.length < MAX_LINES) e.lines.push(lineOf(w));
    unrouted.set(w.itemId, e);
  }
  for (const [itemId, e] of unrouted) {
    out.push({ id: `unrouted:${itemId}`, kind: "unrouted", title: `${e.name} has no workflow`, detail: `${e.count} gift${e.count === 1 ? " waits" : "s wait"} for this item to be put in a workflow. If the item cannot say what is owed (such as where most needed), open each gift and choose its benefit instead.`, itemId, itemName: e.name, count: e.count, lines: e.lines, status: "open" });
  }

  // Section: a new plan that may be an old one carried on (DECISIONS 383). It clears itself when a person answers.
  for (const c of input.today ? openContinuations(input.workOrders, input.today, input.payRules) : []) {
    const money = (n: number): string => `${c.currency ? `${c.currency} ` : ""}${n}`;
    const uk = (d: string): string => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`; // dates read as in the rest of the app
    out.push({ id: `continuation:${c.oldSub}>${c.newSub}`, kind: "continuation", title: `Is this the same sponsorship? ${c.supporterName}, ${c.itemName}`, detail: `The earlier plan (${money(c.oldAmount)}) was expected on ${uk(c.expected)}. A new plan (${money(c.newAmount)}) was first paid on ${uk(c.newFirstPaid)}. The beneficiary is kept until you answer, and the new plan is not given another.`, continuation: { oldSub: c.oldSub, newSub: c.newSub, name: c.supporterName, item: c.itemName, oldAmount: c.oldAmount, newAmount: c.newAmount, currency: c.currency, expected: c.expected, newFirstPaid: c.newFirstPaid }, status: "open" });
  }

  // Section: problems found when a file was imported.
  for (const note of [...new Set(input.notes)]) {
    const id = `import:${hash(note)}`;
    const m = mark(id);
    // Rule (DECISIONS 398): the note an upload leaves about what it loaded is a summary, not a problem.
    out.push({ id, kind: "import", title: /^Salesforce upload:/.test(note) ? "Upload summary" : "Import problem", detail: note, status: m ? "reviewed" : "open", ...(m ? { reviewedAt: m.at, note: m.note } : {}) });
  }

  // Section: changes the audit found, held for a person (Module 1c, DECISIONS 21).
  const byKey = new Map(input.workOrders.map((w) => [w.key, w]));
  for (const r of input.review) {
    const id = `${r.reason}:${r.key}`;
    const m = mark(id);
    const w = byKey.get(r.key);
    out.push({ id, kind: r.reason, title: `${REVIEW_TITLE[r.reason]}: ${r.key}`, detail: `${w ? `${w.itemName}, ${w.supporterName}. ` : ""}${r.message}`, status: m ? "reviewed" : "open", workOrderKey: r.key, ...(w ? { lines: [lineOf(w)] } : {}), ...(r.was ? { was: r.was } : {}), ...(r.now ? { now: r.now } : {}), ...(m ? { reviewedAt: m.at, note: m.note } : {}) });
  }

  // Section: messages waiting to be sent (DECISIONS 353). It clears itself when they are sent or downloaded, never by marking it reviewed.
  if ((input.waiting ?? 0) > 0) {
    const n = input.waiting as number;
    out.push({ id: "messages_waiting", kind: "messages_waiting", title: `${n} message${n === 1 ? "" : "s"} waiting to be sent`, detail: "Build today's list, download the file and load it into the mailing system, then mark them sent.", count: n, page: "communications", status: "open" });
  }

  // Open first, then reviewed. Within each, in the order built.
  return [...out.filter((i) => i.status === "open"), ...out.filter((i) => i.status === "reviewed")];
}

// Applies a person's decision to the saved marks and returns the new marks.
export function applyDecision(marks: Record<string, TriageMark>, id: string, action: "review" | "reopen", at: string, note: string): Record<string, TriageMark> {
  const next = { ...marks };
  if (action === "review") next[id] = { at, note: note.slice(0, 300) };
  else delete next[id];
  return next;
}

/**
 * records.ts
 *
 * What it does: turns the records of the journey into timeline events (DECISIONS 353): assignment, the partner's answer, allocation (and when it ended), the delivery phases, review and a rejection with its reason, the report, completing, feedback, and a beneficiary's enrolment. Each event has a stable ID made from its record, so the change log can be matched to it.
 * Who calls it: build.ts. Depends on: types.ts, plain.ts and the allocation end reasons (modules/09-allocation/allocation.ts, labels only). Pure: records in, events out.
 * Data flow: the records in scope, the state for names, who may see what, and a lookup of who made each step (from the change log) in; a list of events out.
 *
 * Rules:
 * - Rule: a partner sees assignment, its own answer, allocation, the delivery phases, review and a rejection with its reason, and nothing else: no payment, report, feedback, donor or message.
 * - Rule: a step made by the system itself (an automatic assignment or allocation) says so. A step whose maker is not known says nothing about who, rather than guess.
 * - Rule: an allocation that ended is its own event, on the day it ended, with the reason in words.
 */

import { END_LABEL, type Allocation, type EndReason } from "../09-allocation/allocation.js";
import type { Assignment } from "../08-assignment/assignment.js";
import type { Confirmation } from "../11-confirmation/confirmation.js";
import type { Enrolment } from "../07-beneficiaries/enrolments.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import { event, prettify } from "./plain.js";
import type { Audience, TimelineEvent, TimelineState } from "./types.js";

export interface Pieces { assignments: Assignment[]; confirmations: Confirmation[]; progress: ProgressEntry[]; allocations: Allocation[]; enrolments: Enrolment[] }
export interface Voice { audience: Audience; whoOf: (id: string) => string; scope: "gift" | "beneficiary" | "outcome" }

// --- The ID of each record, the same for a record and for the change that logged it ---
export const ids = {
  assignment: (a: { key: string }): string => `asg:${a.key}`,
  confirmation: (c: { key: string; at: string }): string => `cnf:${c.key}:${c.at}`,
  progress: (p: { key: string; kind: string; id: string; at: string }): string => `prg:${p.key}:${p.kind}:${p.id}:${p.at}`,
  allocation: (a: { key: string; enrolmentId: string; outcomeRef: string; at: string }): string => `alc:${a.key}:${a.enrolmentId || a.outcomeRef}:${a.at}`,
  enrolment: (e: { id: string }): string => `enr:${e.id}`,
};

const partnerOf = (s: TimelineState, id: string): string => s.partners.find((p) => p.id === id)?.name ?? "the partner";
const childOf = (s: TimelineState, enrolmentId: string): { id: string; name: string } => {
  const e = s.enrolments.find((x) => x.id === enrolmentId);
  const b = e ? s.beneficiaries.find((x) => x.id === e.beneficiaryId) : undefined;
  return { id: b?.id ?? "", name: b?.name ?? "a beneficiary" };
};

export function eventsFromRecords(s: TimelineState, p: Pieces, v: Voice): TimelineEvent[] {
  const staff = v.audience === "staff";
  const out: TimelineEvent[] = [];
  const stepLabel = (id: string): string => s.stepLabels?.[id] ?? prettify(id);

  for (const a of p.assignments) {
    const who = v.whoOf(ids.assignment(a)) || (a.how === "auto" ? "the system" : "");
    out.push(event({ id: ids.assignment(a), at: a.at, who, stage: "assignment", text: `Assigned to ${partnerOf(s, a.partnerId)}${a.batch !== undefined ? ` (batch ${a.batch})` : ""}`, ...(staff ? { link: { kind: "partner" as const, id: a.partnerId } } : {}) }));
  }
  for (const c of p.confirmations) {
    const name = partnerOf(s, c.partnerId);
    const text = c.answer === "confirmed" ? (c.onBehalf ? `Confirmed for ${name} by OUTCOMES` : `${name} confirmed the gift`) : `${name} rejected the gift: ${c.reason}`;
    out.push(event({ id: ids.confirmation(c), at: c.at, who: c.by, stage: "confirmation", text, status: c.answer === "confirmed" ? "Confirmed" : "Rejected", tone: c.answer === "confirmed" ? "ok" : "bad" }));
  }
  for (const a of p.allocations) {
    const child = a.kind === "beneficiary" ? childOf(s, a.enrolmentId) : { id: "", name: "" };
    const target = a.kind === "outcome" ? `outcome ${a.outcomeRef}` : child.name;
    // Rule: an event never links to the page it is already on, so an outcome's own history has no link to the outcome and a beneficiary's none to the beneficiary.
    const link = a.kind === "outcome" ? (v.scope === "outcome" ? undefined : { kind: "outcome" as const, id: a.outcomeRef }) : child.id && v.scope !== "beneficiary" ? { kind: "beneficiary" as const, id: child.id } : undefined;
    const who = v.whoOf(ids.allocation(a)) || (a.how === "auto" ? "the system" : "");
    out.push(event({ id: ids.allocation(a), at: a.at, who, stage: "allocation", text: `Allocated to ${target}${a.pooled ? " (shared with other gifts)" : ""}${a.parts > 1 ? `, ${a.parts} units` : ""}`, ...(link ? { link } : {}) }));
    if (a.to !== undefined) {
      const why = a.endReason ? END_LABEL[a.endReason as EndReason] : "Ended";
      out.push(event({ id: `alc-end:${ids.allocation(a)}`, at: a.to, stage: "release", text: `Allocation to ${target} ended: ${why}`, status: "Ended", tone: a.endReason === "cancelled" ? "bad" : "info", ...(link ? { link } : {}) }));
    }
  }
  for (const e of p.progress) {
    const id = ids.progress(e);
    const base = { id, at: e.at, who: e.by };
    if (e.kind === "phase") out.push(event({ ...base, stage: "delivery", text: `Phase done: ${stepLabel(e.id)}`, status: "Done", tone: "ok" }));
    else if (e.kind === "reject") out.push(event({ ...base, stage: "review", text: `Sent back to the partner: ${e.reason ?? ""}`, status: "Rejected", tone: "bad" }));
    else if (e.kind === "batch") { if (staff) out.push(event({ ...base, stage: "complete", text: "The batch was closed", status: "Closed" })); }
    else if (e.id === "review") out.push(event({ ...base, stage: "review", text: "Reviewed and approved", status: "Approved", tone: "ok" }));
    else if (e.id === "resubmit") out.push(event({ ...base, stage: "review", text: "Put right by the partner", status: "Done", tone: "ok" }));
    else if (staff && e.id === "report") out.push(event({ ...base, stage: "report", text: "Report recorded as sent to the donor", status: "Reported", tone: "ok" }));
    else if (staff && e.id === "complete") out.push(event({ ...base, stage: "complete", text: "Completed", status: "Complete", tone: "ok" }));
    else if (staff && e.id === "feedback") out.push(event({ ...base, stage: "feedback", text: "Feedback from the donor recorded", status: "Received", tone: "ok" }));
  }
  if (v.scope === "beneficiary") {
    for (const e of p.enrolments) {
      const what = `${s.itemNames?.[e.itemId] ?? "a benefit"}${e.giftProjectId && s.projectNames?.[e.giftProjectId] ? ` in ${s.projectNames[e.giftProjectId]}` : ""}`;
      out.push(event({ id: ids.enrolment(e), at: e.since, stage: "register", text: `Enrolled for ${what}` }));
      if (e.endedOn) out.push(event({ id: `enr-end:${e.id}`, at: e.endedOn, stage: "register", text: `Enrolment for ${what} ended`, status: "Ended" }));
    }
  }
  return out;
}


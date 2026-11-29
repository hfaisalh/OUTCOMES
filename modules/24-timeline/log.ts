/**
 * log.ts
 *
 * What it does: brings the change log into the timeline (DECISIONS 353). The log does three things the records cannot: it says who made a step (an assignment record holds no name), it remembers a step whose record has since been taken away, and it records the taking away itself (a reset, a withdrawal, a release).
 * Who calls it: build.ts. Depends on: types.ts, records.ts (the IDs) and plain.ts. Pure: the summaries and the records in; the same records plus the ones the log remembers, a lookup of who, and the events of things taken back, out.
 * Data flow: for each logged addition, if a record with the same ID exists the log only gives its maker; if none exists the log rebuilds it from the few facts it kept. A removal that comes with an addition of the same record in the same save is an update, not a removal, and is not listed.
 *
 * Rules:
 * - Rule: an event is never listed twice. A step that is in a record and in the log is one event.
 * - Rule: a record taken away leaves two events, when it was done and when it was taken back, so the history says what happened and not only what is left.
 * - Rule: the log never gives a name, a place or a message: it holds only the short list of facts in summary.ts.
 */

import type { Allocation } from "../09-allocation/allocation.js";
import type { Assignment } from "../08-assignment/assignment.js";
import type { Confirmation } from "../11-confirmation/confirmation.js";
import type { Enrolment } from "../07-beneficiaries/enrolments.js";
import type { ProgressEntry } from "../12-progress/progress.js";
import { event, prettify } from "./plain.js";
import { ids, type Pieces } from "./records.js";
import type { ChangeSummary, Stage, TimelineEvent, TimelineState } from "./types.js";

const num = (v: string | undefined): number => (v === undefined || v === "" ? 0 : Number(v));

// A record rebuilt from the few facts the log kept, or nothing when the section is not one a timeline shows.
function rebuilt(c: ChangeSummary): { section: keyof Pieces; record: unknown; id: string } | undefined {
  const f = c.fields;
  if (c.section === "assignments") { const r: Assignment = { key: c.key, partnerId: f["partnerId"] ?? "", giftProjectId: f["giftProjectId"] ?? "", itemId: f["itemId"] ?? "", parts: 1, how: f["how"] === "manual" ? "manual" : "auto", at: f["at"] || c.at, ...(f["batch"] ? { batch: num(f["batch"]) } : {}) }; return { section: "assignments", record: r, id: ids.assignment(r) }; }
  if (c.section === "confirmations") { const r: Confirmation = { key: c.key, partnerId: f["partnerId"] ?? "", answer: f["answer"] === "rejected" ? "rejected" : "confirmed", at: f["at"] || c.at, by: f["by"] || c.by, reason: f["reason"] ?? "", ...(f["onBehalf"] === "true" ? { onBehalf: true } : {}) }; return { section: "confirmations", record: r, id: ids.confirmation(r) }; }
  if (c.section === "progress") { const r: ProgressEntry = { key: c.key, kind: (f["kind"] as ProgressEntry["kind"]) || "stage", id: f["id"] ?? "", at: f["at"] || c.at, by: f["by"] || c.by, ...(f["reason"] ? { reason: f["reason"] } : {}) }; return { section: "progress", record: r, id: ids.progress(r) }; }
  if (c.section === "allocations") {
    const r: Allocation = { key: c.key, kind: f["kind"] === "outcome" ? "outcome" : "beneficiary", enrolmentId: f["enrolmentId"] ?? "", outcomeRef: f["outcomeRef"] ?? "", giftProjectId: f["giftProjectId"] ?? "", itemId: f["itemId"] ?? "", parts: num(f["parts"]) || 1, how: f["how"] === "manual" ? "manual" : "auto", at: f["at"] || c.at, ...(f["to"] ? { to: f["to"] } : {}), ...(f["endReason"] ? { endReason: f["endReason"] as Allocation["endReason"] } : {}), ...(f["pooled"] === "true" ? { pooled: true as const } : {}) };
    return { section: "allocations", record: r, id: ids.allocation(r) };
  }
  if (c.section === "enrolments") { const r: Enrolment = { id: c.key, beneficiaryId: f["beneficiaryId"] ?? "", giftProjectId: f["giftProjectId"] ?? "", clusterId: "", itemId: f["itemId"] ?? "", role: "", status: (f["status"] as Enrolment["status"]) || "active", since: f["since"] || c.at.slice(0, 10), ...(f["endedOn"] ? { endedOn: f["endedOn"] } : {}) }; return { section: "enrolments", record: r, id: ids.enrolment(r) }; }
  return undefined;
}

const STAGE_OF: Record<string, Stage> = { assignments: "assignment", confirmations: "confirmation", allocations: "release", progress: "delivery", enrolments: "register" };
const THING: Record<string, string> = { assignments: "The assignment to a partner", confirmations: "The partner's answer", allocations: "The allocation", progress: "A step", enrolments: "The enrolment" };

export interface Merged { pieces: Pieces; whoOf: (id: string) => string; removals: TimelineEvent[]; gone: Set<string> } // gone: the IDs of records the log remembers and the records no longer hold

export function mergeLog(s: TimelineState, now: Pieces, wanted: (c: ChangeSummary) => boolean): Merged {
  const changes = (s.changes ?? []).filter(wanted);
  const have = new Set<string>([...now.assignments.map(ids.assignment), ...now.confirmations.map(ids.confirmation), ...now.progress.map(ids.progress), ...now.allocations.map(ids.allocation), ...now.enrolments.map(ids.enrolment)]);
  const made = new Map<string, string>();
  const pieces: Pieces = { assignments: [...now.assignments], confirmations: [...now.confirmations], progress: [...now.progress], allocations: [...now.allocations], enrolments: [...now.enrolments] };
  const gone = new Set<string>();
  const addedAt = new Set<string>(); // "save|section|id": a removal with a matching addition is an update
  for (const c of changes.filter((x) => x.change === "added")) {
    const r = rebuilt(c);
    if (!r) continue;
    addedAt.add(`${c.at}|${c.section}|${r.id}`);
    if (!made.has(r.id) && c.by) made.set(r.id, c.by);
    if (!have.has(r.id)) { have.add(r.id); gone.add(r.id); (pieces[r.section] as unknown[]).push(r.record); }
  }
  const removals: TimelineEvent[] = [];
  for (const c of changes.filter((x) => x.change === "removed")) {
    const r = rebuilt(c);
    if (!r || addedAt.has(`${c.at}|${c.section}|${r.id}`)) continue;
    const prog = c.section === "progress" ? ` "${s.stepLabels?.[c.fields["id"] ?? ""] ?? prettify(c.fields["id"] ?? "")}"` : "";
    removals.push(event({ id: `rm:${c.at}:${c.section}:${r.id}`, at: c.at, who: c.by, stage: STAGE_OF[c.section] ?? "release", text: `${THING[c.section] ?? "A record"}${prog} was taken back`, status: "Taken back", tone: "info", source: "log" }));
  }
  return { pieces, whoOf: (id) => made.get(id) ?? "", removals, gone };
}

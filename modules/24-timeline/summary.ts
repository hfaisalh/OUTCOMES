/**
 * summary.ts
 *
 * What it does: cuts one change-log entry down to the few facts a timeline needs (DECISIONS 353). The log keeps whole records, and a beneficiary's record holds sensitive details, so only a short list of named fields leaves the server, never the record.
 * Who calls it: the server's history read (modules/00-platform/outcomes/history.ts) and the tests. Depends on: types.ts. Pure: no database, no screen.
 * Data flow: a logged entry in; a summary with a handful of text fields out, or nothing when the section is not part of any timeline.
 *
 * Rules:
 * - Rule: only the fields listed for a section are kept. A beneficiary's name, birth date, place or notes are never among them, nor a donor's name, nor a message's text or link.
 * - Rule: a section that no timeline shows (costs, templates, parked stock) gives nothing.
 */

import type { ChangeSummary } from "./types.js";

interface Entry { at: string; by: string; action: string; section: string; key: string; change: "added" | "removed"; record: unknown }

// The fields kept for each section.
const FIELDS: Record<string, string[]> = {
  assignments: ["partnerId", "batch", "how", "giftProjectId", "itemId", "at"],
  confirmations: ["partnerId", "answer", "reason", "at", "by", "onBehalf"],
  progress: ["kind", "id", "reason", "at", "by"],
  allocations: ["kind", "enrolmentId", "outcomeRef", "parts", "how", "at", "to", "endReason", "pooled", "itemId", "giftProjectId"],
  enrolments: ["beneficiaryId", "giftProjectId", "itemId", "status", "since", "endedOn"],
  beneficiaries: ["status"],
};

export function summariseChange(e: Entry): ChangeSummary | null {
  const keep = FIELDS[e.section];
  if (!keep) return null;
  const rec = (e.record ?? {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const f of keep) {
    const v = rec[f];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") fields[f] = String(v);
  }
  return { at: e.at, by: e.by, action: e.action, section: e.section, key: e.key, change: e.change, fields };
}

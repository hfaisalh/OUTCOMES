/**
 * scopes.ts
 *
 * What it does: works out what belongs to a gift, a beneficiary or an outcome (DECISIONS 353): which gifts are involved, which allocations count, and which change-log entries to ask for. The same scope decides what the server is asked for, so the log is read for these keys and nothing else.
 * Who calls it: timeline.ts, the history read on the server and the screens (to know what to ask for). Depends on: types.ts. Pure.
 * Data flow: the state and the kind and ID asked about in; a scope out.
 *
 * Rules:
 * - Rule: a gift's scope is its own assignment key. A beneficiary's is its enrolments and the gifts allocated to them. An outcome's is the gifts allocated to it.
 * - Rule: a beneficiary's or an outcome's timeline shows only the allocations to that beneficiary or outcome, never where the same gift went before or after, which would name another beneficiary.
 * - Rule: at most MAX_KEYS keys are asked of the log in one go.
 */

import type { Allocation } from "../09-allocation/allocation.js";
import type { ChangeSummary, TimelineState } from "./types.js";

export const MAX_KEYS = 60;
export type ScopeKind = "gift" | "beneficiary" | "outcome";

export interface Scope {
  kind: ScopeKind;
  id: string;
  giftKeys: Set<string>;
  enrolmentIds: Set<string>;
  allocationWanted: (a: Allocation) => boolean;
  logWanted: (c: ChangeSummary) => boolean;
  keys: string[]; // what to ask the change log for
}

const GIFT_SECTIONS = new Set(["assignments", "confirmations", "progress"]);

export function scopeOf(kind: ScopeKind, id: string, s: TimelineState): Scope {
  if (kind === "gift") {
    const giftKeys = new Set([id]);
    return { kind, id, giftKeys, enrolmentIds: new Set(), allocationWanted: (a) => a.key === id, logWanted: (c) => c.key === id && c.section !== "beneficiaries", keys: [id] };
  }
  if (kind === "beneficiary") {
    const enrolmentIds = new Set(s.enrolments.filter((e) => e.beneficiaryId === id).map((e) => e.id));
    const giftKeys = new Set(s.allocations.filter((a) => a.kind === "beneficiary" && enrolmentIds.has(a.enrolmentId)).map((a) => a.key));
    const logWanted = (c: ChangeSummary): boolean => (GIFT_SECTIONS.has(c.section) && giftKeys.has(c.key)) || (c.section === "allocations" && enrolmentIds.has(c.fields["enrolmentId"] ?? "")) || (c.section === "enrolments" && enrolmentIds.has(c.key)) || (c.section === "beneficiaries" && c.key === id);
    return { kind, id, giftKeys, enrolmentIds, allocationWanted: (a) => a.kind === "beneficiary" && enrolmentIds.has(a.enrolmentId), logWanted, keys: [id, ...enrolmentIds, ...giftKeys].slice(0, MAX_KEYS) };
  }
  const giftKeys = new Set(s.allocations.filter((a) => a.kind === "outcome" && a.outcomeRef === id).map((a) => a.key));
  const logWanted = (c: ChangeSummary): boolean => (GIFT_SECTIONS.has(c.section) && giftKeys.has(c.key)) || (c.section === "allocations" && c.fields["outcomeRef"] === id);
  return { kind, id, giftKeys, enrolmentIds: new Set(), allocationWanted: (a) => a.kind === "outcome" && a.outcomeRef === id, logWanted, keys: [...giftKeys].slice(0, MAX_KEYS) };
}

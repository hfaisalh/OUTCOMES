/**
 * timeline.ts
 *
 * What it does: the three timelines (DECISIONS 353): what happened to one gift, to one beneficiary, and to one outcome, in order, in plain words. When a donor, a partner or a beneficiary asks "what happened?", this is the answer.
 * Who calls it: the gift window, the beneficiary window and the Outcomes page (app/timeline), the server's history read for the keys to ask the log for, and the partner portal for a partner's own reduced timeline. Depends on: build.ts, scopes.ts and types.ts. Pure: no database, no screen.
 * Data flow: the state (the records, and the change summaries the server gave for these keys) and the ID asked about in; a Timeline out.
 *
 * Rules:
 * - Rule: a gift's timeline starts with the gift itself, the first payment (staff only), then the journey. It is built for one assignment key: the subscription as "sub:" and its ID, or the line ID of a one-off payment.
 * - Rule: a beneficiary or outcome timeline never shows a donor's name or contact, a report link or the words of a message. Staff may see that a report was sent to the sponsor and its status.
 * - Rule: a partner's timeline is built from the partner's own slice and holds only its own work (see build.ts).
 */

import { buildTimeline } from "./build.js";
import { event } from "./plain.js";
import { scopeOf, type Scope } from "./scopes.js";
import type { Audience, Timeline, TimelineEvent, TimelineState } from "./types.js";

// The payments of a gift, as events: the first one is the gift arriving, the latest one is the last payment. Staff only.
function paymentEvents(s: TimelineState, key: string): TimelineEvent[] {
  const mine = s.workOrders.filter((w) => (w.subscriptionId !== "" && `sub:${w.subscriptionId}` === key) || w.key === key).sort((a, b) => a.paidDate.localeCompare(b.paidDate));
  const first = mine[0], last = mine[mine.length - 1];
  if (!first || !last) return [];
  // Rule: "2 of 12" for a plan with an end; "payment 2" for a plan that goes on with no end (the CRM says Indefinitely), never "2 of Indefinitely".
  const of = (w: typeof first): string => (w.instalmentNumber === "" ? "" : /^\d+$/.test(w.instalmentCount) ? ` (payment ${w.instalmentNumber} of ${w.instalmentCount})` : ` (payment ${w.instalmentNumber})`);
  const out = [event({ id: `pay:${key}:first`, at: first.paidDate, stage: "gift", text: `Gift received from ${first.supporterName} for ${first.itemName}${of(first)}`, status: "Paid", tone: "ok" })];
  if (mine.length > 1) out.push(event({ id: `pay:${key}:last`, at: last.paidDate, stage: "payment", text: `Latest payment received${of(last)}; ${mine.length} payments in all`, status: "Paid", tone: "ok" }));
  return out;
}

export const timelineOfGift = (s: TimelineState, giftKey: string, audience: Audience = "staff", partnerId?: string): Timeline =>
  buildTimeline(s, scopeOf("gift", giftKey, s), { audience, ...(partnerId !== undefined ? { partnerId } : {}), ...(audience === "staff" ? { extras: paymentEvents(s, giftKey) } : {}) });

export const timelineOfBeneficiary = (s: TimelineState, beneficiaryId: string, audience: Audience = "staff", partnerId?: string): Timeline =>
  buildTimeline(s, scopeOf("beneficiary", beneficiaryId, s), { audience, ...(partnerId !== undefined ? { partnerId } : {}) });

export const timelineOfOutcome = (s: TimelineState, outcomeRef: string, audience: Audience = "staff", partnerId?: string): Timeline =>
  buildTimeline(s, scopeOf("outcome", outcomeRef, s), { audience, ...(partnerId !== undefined ? { partnerId } : {}) });

// What to ask the change log for, so the server reads these keys and nothing else.
export const keysFor = (kind: Scope["kind"], id: string, s: TimelineState): string[] => scopeOf(kind, id, s).keys;

/**
 * communications.ts
 *
 * What it does: the messages OUTCOMES asked a mailing system to send, as timeline events (DECISIONS 353): which message, its status (created, exported, sent or failed) and when that last changed. A hook is left for "the donor opened the report" (decision 350, step 3).
 * Who calls it: build.ts, for staff only. Depends on: the outbox types (modules/23-outbox/types.ts), plain.ts and types.ts. Pure.
 * Data flow: the outbox and the gifts in scope in; events out.
 *
 * Rules:
 * - Rule: a message shows its kind, the day it was due and its status. Never the donor's email, the report link or the token. On a gift, staff may open the message itself (DECISIONS 399); elsewhere never its words. On a gift the sponsor's display name is shown (staff see it there already); on a beneficiary or an outcome it says "the sponsor".
 * - Rule (DECISIONS 355): when the donor opened the report, and when a link was switched off, made new or locked, are events too, for staff only. They hold no address, no password and no code, only what happened and when. Wrong tries are not events, only the lock they led to.
 * - Rule: the outbox keeps only the latest status of a message, so each message is one event, dated when that status was set.
 */

import { kindLabel, STATUSES } from "../23-outbox/types.js";
import type { AccessOutcome } from "../25-report-page/types.js";
import { dmy, event } from "./plain.js";
import type { TimelineEvent, TimelineState } from "./types.js";

const ACCESS: Partial<Record<AccessOutcome, { text: (who: string) => string; status: string; tone: "ok" | "bad" | "info" }>> = {
  opened: { text: (who) => `${who} opened the report`, status: "Opened", tone: "ok" },
  revoked: { text: () => "The report link was switched off", status: "Switched off", tone: "info" },
  reissued: { text: () => "A new report link was made", status: "Reissued", tone: "info" },
  locked: { text: () => "The report link was locked after wrong tries", status: "Locked", tone: "bad" },
};

export function communicationEvents(s: TimelineState, giftKeys: Set<string>, scope: "gift" | "beneficiary" | "outcome"): TimelineEvent[] {
  const mine = s.outbox.filter((i) => giftKeys.has(i.giftKey));
  const who = scope === "gift" ? "The donor" : "The sponsor";
  const tries = mine.flatMap((i) => (i.access?.log ?? []).flatMap((e, n) => { const a = ACCESS[e.outcome]; return a ? [event({ id: `acc:${i.id}:${n}:${e.at}`, at: e.at, stage: "communication", text: a.text(who), status: a.status, tone: a.tone })] : []; }));
  return [...tries, ...mine.map((i) => {
    const to = scope === "gift" ? i.donorName : "the sponsor";
    const due = i.status === "queued" ? `, due ${dmy(i.sendDate)}` : "";
    const told = event({ id: `msg:${i.id}`, at: i.statusAt, stage: "communication", text: `${kindLabel(i.kind)} to ${to}${due}`, status: STATUSES.find((x) => x.id === i.status)?.label ?? i.status, tone: i.status === "sent" ? "ok" : i.status === "failed" ? "bad" : "info" });
    return scope === "gift" ? { ...told, message: i.id } : told; // only on a gift: elsewhere the words of a message are never shown
  })];
}

/**
 * communications.ts
 *
 * What it does: the messages OUTCOMES asked a mailing system to send, as timeline events (DECISIONS 353): which message, its status (queued, exported, sent or failed) and when that last changed. A hook is left for "the donor opened the report" (decision 350, step 3).
 * Who calls it: build.ts, for staff only. Depends on: the outbox types (modules/23-outbox/types.ts), plain.ts and types.ts. Pure.
 * Data flow: the outbox and the gifts in scope in; events out.
 *
 * Rules:
 * - Rule: a message shows its kind, the day it was due and its status. Never the donor's email, the report link, the token, the subject or the words of the message. On a gift the sponsor's display name is shown (staff see it there already); on a beneficiary or an outcome it says "the sponsor".
 * - Rule: the outbox keeps only the latest status of a message, so each message is one event, dated when that status was set.
 */

import { kindLabel, STATUSES } from "../23-outbox/types.js";
import { dmy, event } from "./plain.js";
import type { TimelineEvent, TimelineState } from "./types.js";

export function communicationEvents(s: TimelineState, giftKeys: Set<string>, scope: "gift" | "beneficiary" | "outcome"): TimelineEvent[] {
  return s.outbox.filter((i) => giftKeys.has(i.giftKey)).map((i) => {
    const to = scope === "gift" ? i.donorName : "the sponsor";
    const due = i.status === "queued" ? `, due ${dmy(i.sendDate)}` : "";
    return event({ id: `msg:${i.id}`, at: i.statusAt, stage: "communication", text: `${kindLabel(i.kind)} to ${to}${due}`, status: STATUSES.find((x) => x.id === i.status)?.label ?? i.status, tone: i.status === "sent" ? "ok" : i.status === "failed" ? "bad" : "info" });
  });
}

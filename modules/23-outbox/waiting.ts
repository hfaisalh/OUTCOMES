/**
 * waiting.ts
 *
 * What it does: how many messages in the outbox are waiting for a person to send them (DECISIONS 353): queued, and due today or earlier.
 * Who calls it: the Needs attention list (modules/00-platform/handlers.ts and the demo in app/session/view.ts), the Home page and the tests. Depends on: types.ts. Pure: no database, no screen.
 * Data flow: the outbox and today's date in; a number out.
 *
 * Rules:
 * - Rule: a message waits when it is queued and its send day is today or earlier. A message due in the future is not waiting yet. One that was exported, sent or failed is not waiting (a failed one is shown on the Communications page).
 */

import type { Outbox } from "./types.js";

export const waitingCount = (box: Outbox | undefined, today: string): number => (box?.records ?? []).filter((i) => i.status === "queued" && i.sendDate <= today).length;

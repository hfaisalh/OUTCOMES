/**
 * missed-payment.ts
 *
 * What it does: a short note for a sponsor whose payment has not arrived (DECISIONS 351, 339). It says what is missing and what happens if it does not go through, and it can be sent on its own or added to a report.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: it says how many days are left (the grace days), then what happens: the place is detached from the sponsorship.
 */

import { BEHIND, note, p, page } from "./layout.js";
import type { Starter } from "./types.js";

export const missedPayment: Starter = {
  key: "missed-payment", name: "Missed payment reminder", kind: "reminder",
  use: "A note to a sponsor whose latest payment has not arrived, sent on its own.",
  subject: "A note about your {{benefit}}",
  html: page("A note about your {{benefit}}", [
    p("Dear {{supporter}},"),
    p("Thank you for your {{benefit}} of {{amount}}. This is a short note about its latest payment."),
    note(`${BEHIND} You have {{grace_days}} days.`),
    p("If you have already paid, thank you, and please ignore this note."),
  ].join("")),
};

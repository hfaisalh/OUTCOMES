/**
 * sponsorship-report.ts
 *
 * What it does: the progress report for a living sponsorship (DECISIONS 351): a gift that keeps being paid and is reported on again each cycle, for a person. It has a first-report thank you, a last-report goodbye, the photo and, when payments are behind, the reminder.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: the payment reminder is a section shown only when payments are behind, so one template serves a sponsorship in good standing and one that is not (DECISIONS 339).
 */

import { bar, BEHIND, button, facts, note, p, page, photo, when, password } from "./layout.js";
import type { Starter } from "./types.js";

export const sponsorshipReport: Starter = {
  key: "sponsorship-report", name: "Sponsorship progress report", kind: "report",
  use: "The repeating report for a sponsorship, sent each cycle while payments continue.",
  subject: "Your {{benefit}} update from {{organisation}}",
  html: page("An update on your {{benefit}}", [
    p("Dear {{supporter}},"),
    when("first_report", p("Thank you for starting your {{benefit}}. This is the first update on how your gift is being used.")),
    p("Here is how things are going for {{beneficiary_first_name}}: {{progress}}"),
    bar(),
    p("{{percent}} of the work is done. The next step is due on {{next_due}}."),
    when("has_photo", photo()),
    facts([["Your gift", "{{amount}}, since {{since}}"], ["Project", "{{project}}"], ["Delivered by", "{{partner}}"]]),
    when("behind", note(BEHIND)),
    when("last_report", p("This is the last update for this gift. Thank you for what you have made possible.")),
    button("See the full report", "report_link"),
    password(),
  ].join("")),
};

/**
 * activity-report.ts
 *
 * What it does: the report for an event or activity (DECISIONS 351): a camp, a meal, a training day. It says it took place, when and with whom, with a photo if there is one.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: an activity is reported once it has happened, so it never says how far along it is.
 */

import { button, facts, p, page, photo, when, password } from "./layout.js";
import type { Starter } from "./types.js";

export const activityReport: Starter = {
  key: "activity-report", name: "Activity report", kind: "report",
  use: "The report for an event or activity once it has taken place.",
  subject: "Your {{benefit}} took place",
  html: page("Your {{benefit}} took place", [
    p("Dear {{supporter}},"),
    p("The activity you supported was held with {{partner}} and finished on {{completed_on}}. {{progress}}"),
    when("has_photo", photo()),
    when("shared_outcome", p("Your gift was shared with other supporters, who together made this possible.")),
    facts([["Your gift", "{{amount}}, since {{since}}"], ["Project", "{{project}}"]]),
    button("See the full report", "report_link"),
    password(),
  ].join("")),
};

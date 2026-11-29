/**
 * milestone-report.ts
 *
 * What it does: the report for work done in phases (DECISIONS 351): a livelihood, a loan, a build with several steps. It shows how far along the work is, with a bar, and when the next step is due.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: the percent and the next due day come from the workflow's phases, so the donor always hears the same thing the partner is working to.
 */

import { bar, button, facts, p, page, photo, when, password } from "./layout.js";
import type { Starter } from "./types.js";

export const milestoneReport: Starter = {
  key: "milestone-report", name: "Milestone report", kind: "report",
  use: "A report for work done in phases, with how far along it is and when the next step is due.",
  subject: "A progress update on your {{benefit}}",
  html: page("Progress on your {{benefit}}", [
    p("Dear {{supporter}},"),
    p("The work you are supporting through {{project}} is moving along. {{progress}}"),
    bar(),
    p("{{percent}} of the work is done. The next step is due on {{next_due}}."),
    when("has_photo", photo()),
    when("shared_outcome", p("Your gift is shared with other supporters, and the work is reported to each of you.")),
    facts([["Your gift", "{{amount}}, since {{since}}"], ["Delivered by", "{{partner}}"]]),
    button("See the full report", "report_link"),
    password(),
  ].join("")),
};

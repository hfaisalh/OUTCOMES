/**
 * delivered-report.ts
 *
 * What it does: the report for a gift that is delivered once (DECISIONS 351): a pump, a house, a distribution. It says what was delivered, when and by whom, and, when the gift was shared with other supporters, thanks them together.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: a shared outcome says so, because the donor gave part of something and should know it was finished with others (DECISIONS 341).
 */

import { button, facts, p, page, photo, when, password } from "./layout.js";
import type { Starter } from "./types.js";

export const deliveredReport: Starter = {
  key: "delivered-report", name: "Delivered once report", kind: "report",
  use: "The one report for something delivered once, such as a pump, a house or a distribution.",
  subject: "Your {{benefit}} has been delivered",
  html: page("Your gift has been delivered", [
    p("Dear {{supporter}},"),
    p("We are pleased to tell you that your {{benefit}} ({{outcome_ref}}) was completed on {{completed_on}}. It was delivered by {{partner}} through {{project}}."),
    when("shared_outcome", p("Your gift was shared with other supporters, who together made this possible. Thank you for being one of them.")),
    p("{{progress}}"),
    when("has_photo", photo()),
    facts([["Your gift", "{{amount}}, since {{since}}"], ["Reference", "{{outcome_ref}}"], ["Completed", "{{completed_on}}"]]),
    button("See the full report", "report_link"),
    password(),
  ].join("")),
};

/**
 * feedback-request.ts
 *
 * What it does: the request for the donor's appraisal (DECISIONS 351, 232): how was their experience, and were they satisfied with the service. It is the end of the report cycle and the start of a conversation.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: it asks, it does not push: the donor can answer by replying, and the report is one click away.
 */

import { button, p, page, password } from "./layout.js";
import type { Starter } from "./types.js";

export const feedbackRequest: Starter = {
  key: "feedback-request", name: "Feedback request", kind: "feedback",
  use: "Asks the donor how their experience was and whether they were satisfied.",
  subject: "How was your experience, {{supporter}}?",
  html: page("We would value your thoughts", [
    p("Dear {{supporter}},"),
    p("Your {{benefit}} with {{project}} has reached a good point. We would like to know how it went for you: how was your experience, and were you satisfied with our service?"),
    p("You can reply to this email with a few words. Your answer helps us do better."),
    button("See your report", "report_link"),
    password(),
  ].join("")),
};

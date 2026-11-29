/**
 * invitation-to-continue.ts
 *
 * What it does: the thank you and invitation to keep giving (DECISIONS 351): sent at the end, it thanks the donor, says what their gift did, and offers a way to give again or take part in something new.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: it invites once, warmly, and never pressures; the report stays one link away.
 */

import { button, p, page, textLink } from "./layout.js";
import type { Starter } from "./types.js";

export const invitationToContinue: Starter = {
  key: "invitation-to-continue", name: "Invitation to continue giving", kind: "feedback",
  use: "Thanks the donor at the end and invites them to give again or take part in something new.",
  subject: "Thank you, {{supporter}}. Would you like to do more?",
  html: page("Thank you", [
    p("Dear {{supporter}},"),
    p("Thank you for your {{benefit}}. It made a real difference through {{project}}."),
    p(`If you would like to give again, or to take part in something new, we would be glad to have you with us. You can also ${textLink("read your report", "report_link")} again at any time.`),
    button("Give again", "giving_link"),
  ].join("")),
};

/**
 * renewal-invitation.ts
 *
 * What it does: the invitation to renew when a sponsor's plan has come to an end (DECISIONS 351, 340): the beneficiary's place is kept for the renewal days, and the donor is invited to carry on before then.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: it states the day the place is kept until, so the donor knows how long they have.
 */

import { button, p, page } from "./layout.js";
import type { Starter } from "./types.js";

export const renewalInvitation: Starter = {
  key: "renewal-invitation", name: "Renewal invitation", kind: "reminder",
  use: "An invitation to renew when a plan has ended, while the place is still being kept.",
  subject: "Would you like to keep supporting {{beneficiary_first_name}}?",
  html: page("Would you like to carry on?", [
    p("Dear {{supporter}},"),
    p("Your {{benefit}} plan has come to an end. We are keeping {{beneficiary_first_name}}'s place for you until {{renew_by}}, so that you can carry on if you would like to."),
    button("Renew your support", "giving_link"),
    p("If you do not renew, the place will be offered to someone else after that day. Either way, thank you for what you have already done."),
  ].join("")),
};

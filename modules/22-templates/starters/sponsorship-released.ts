/**
 * sponsorship-released.ts
 *
 * What it does: the notice that a sponsorship has ended because payments stopped (DECISIONS 351, 339, 340): the grace days passed, the place has been released, and the donor is thanked and invited to start again.
 * Who calls it: index.ts (the library) and the tests. Depends on: layout.ts for the shared pieces and types.ts. Pure: text out.
 * Data flow: static words and fields out; the gift's values are merged in later (render.ts).
 *
 * Rule: it is kind and plain: it says what happened, thanks the donor for what they gave, and offers a way back.
 */

import { button, p, page } from "./layout.js";
import type { Starter } from "./types.js";

export const sponsorshipReleased: Starter = {
  key: "sponsorship-released", name: "Sponsorship released notice", kind: "reminder",
  use: "The notice that a sponsorship has ended because payments did not resume in time.",
  subject: "Your {{benefit}} has ended",
  html: page("Your {{benefit}} has ended", [
    p("Dear {{supporter}},"),
    p("We did not receive your payments within {{grace_days}} days, so your {{benefit}} for {{beneficiary_first_name}} has ended and the place has been released so that someone else can be supported."),
    p("Thank you for all you have given since {{since}}. It made a real difference."),
    p("If you would like to start again, you can do so at any time."),
    button("Start again", "giving_link"),
  ].join("")),
};

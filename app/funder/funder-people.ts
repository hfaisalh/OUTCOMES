/**
 * funder-people.ts
 *
 * What it does: the "Your people" card on a funder's screen, for its administrator only (DECISIONS 417, 421), with the funder's roles. The card itself is shared with partners (app/shared/people-card.ts).
 * Who calls it: funder-home.ts. Depends on: the shared card, the funder roles and the funder screen state. Pure: data in, HTML out.
 */

import { FUNDER_ACCESS } from "../../modules/29-proposals/funder-access";
import type { FunderScreen } from "../shared/api";
import { peopleCardHtml as card } from "../shared/people-card";
import { funderUi } from "./funder-ui";

export const peopleCardHtml = (s: FunderScreen, me = ""): string => card(s.people, s.roles ?? FUNDER_ACCESS, "fnu", funderUi, me);

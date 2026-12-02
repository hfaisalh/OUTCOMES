/**
 * partner-users.ts
 *
 * What it does: a partner managing its own people (DECISIONS 421), with the partner's roles (administrator, field officer, viewer). The rules are those of every partner or funder (org-people.ts).
 * Who calls it: the partner handler (partner-handler.ts) and the tests. Depends on: org-people.ts and the partner roles.
 * Data flow: every account of the organisation, the partner's id and the request in; every account (changed) and a message out.
 */

import { isPartnerAccess, partnerAccessOf } from "../13-partner-portal/partner-access.js";
import { PARTNER_ROLE, type Login, type PublicLogin } from "./logins.js";
import { applyPeopleAction, peopleOf, type Kind } from "./org-people.js";

const kindOf = (partnerId: string): Kind => ({ role: PARTNER_ROLE, id: partnerId, idField: "partnerId", prefix: "pnu-", isAccess: isPartnerAccess, accessOf: partnerAccessOf });
export const partnerPeople = (all: Login[], partnerId: string): PublicLogin[] => peopleOf(all, kindOf(partnerId));
export const applyPartnerUserAction = (all: Login[], partnerId: string, b: Record<string, unknown>) => applyPeopleAction(all, kindOf(partnerId), b);

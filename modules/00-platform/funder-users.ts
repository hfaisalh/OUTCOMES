/**
 * funder-users.ts
 *
 * What it does: a funder managing its own people (DECISIONS 417, 421), with the funder's roles (administrator, programmes manager, manager, compliance manager). The rules are those of every partner or funder (org-people.ts).
 * Who calls it: the funder handler (funder-handler.ts) and the tests. Depends on: org-people.ts and the funder roles.
 * Data flow: every account of the organisation, the funder's id and the request in; every account (changed) and a message out.
 */

import { FUNDER_ROLE, funderAccessOf, isFunderAccess } from "../29-proposals/funder-access.js";
import type { Login, PublicLogin } from "./logins.js";
import { applyPeopleAction, peopleOf, type Kind } from "./org-people.js";

const kindOf = (funderId: string): Kind => ({ role: FUNDER_ROLE, id: funderId, idField: "funderId", prefix: "fnu-", isAccess: isFunderAccess, accessOf: funderAccessOf });
export const funderPeople = (all: Login[], funderId: string): PublicLogin[] => peopleOf(all, kindOf(funderId));
export const applyFunderUserAction = (all: Login[], funderId: string, b: Record<string, unknown>) => applyPeopleAction(all, kindOf(funderId), b);

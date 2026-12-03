/**
 * starters.ts
 *
 * What it does: the starting points for a new organisation role (DECISIONS 454). An organisation names a role in its own words and picks what kind of work the person does, or how much they may do; the starting point fills in the eight areas of the work, and the organisation then changes any of them.
 * Who calls it: actions.ts (adding a role) and the roles screen (app/platform/privileges-page.ts, the Start from list). Depends on: areas.ts and the permission names in app/menu.ts. Pure.
 * Data flow: a starting point's id in; its name, what it is for and the privileges it fills in, out.
 *
 * Rules:
 * - Rule: a starting point is only a shortcut. Nothing is kept of it: afterwards the role is simply the privileges it holds.
 * - Rule: nothing sensitive is given by accident. No starting point gives Approve, or Settings, data and people (which can make another administrator), and only the one for beneficiary records gives sight of the Beneficiary register, where the children are.
 * - Rule (DECISIONS 457): only Programmes and delivery, and Finance and funders, see partner costs and rates.
 * - Rule: no starting point gives Delete. Removing records is a choice the organisation makes for a role itself.
 * - Rule: starting points are for organisation roles. A partner's and a funder's roles have two or three privileges each and need none.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { AREAS, areaPerm, STEPS, type AreaId, type AreaLevel, type AreaStep } from "./areas.js";
import type { AccountType } from "./catalogue.js";

// --- The shape ---
export interface Starter {
  id: string;
  group: "work" | "reach"; // by what the person does, or by how much they may do
  name: string;
  what: string; // one line shown beside it
  privileges: string[];
}
export const STARTER_GROUPS: { id: Starter["group"]; name: string }[] = [{ id: "work", name: "By what they do" }, { id: "reach", name: "By how much they may do" }];

// The privileges of a set of levels: every step up to the level, for each area named. An area not named is None.
function fill(levels: Partial<Record<AreaId, AreaLevel>>, extra: string[] = []): string[] {
  const upTo = (l: AreaLevel | undefined): number => STEPS.indexOf((l ?? "none") as AreaStep);
  return [...AREAS.flatMap((a) => STEPS.filter((_, i) => i <= upTo(levels[a.id])).map((st) => areaPerm(a.id, st))), ...extra];
}

// --- The starting points, in the order they are offered ---
export const STARTERS: Starter[] = [
  { id: "programmes", group: "work", name: "Programmes and delivery", what: "Runs the work with partners: assigns gifts, follows progress, looks after partners, projects and beneficiaries.", privileges: fill({ gifts: "view", assignment: "edit", progress: "edit", beneficiaries: "edit", partners: "edit" }, [P.dashboards, P.seeCosts]) },
  { id: "donor-care", group: "work", name: "Donor care", what: "Answers donors: looks after gifts, reads progress and sends what donors are told. Does not see the Beneficiary register.", privileges: fill({ gifts: "edit", assignment: "view", progress: "view", communications: "edit" }, [P.dashboards]) },
  { id: "safeguarding", group: "work", name: "Beneficiary records and safeguarding", what: "Keeps the Beneficiary register and enrolments, and sees the partners and projects they belong to. Nothing else.", privileges: fill({ beneficiaries: "edit", partners: "view" }) },
  { id: "finance", group: "work", name: "Finance and funders", what: "Funders, price lists, proposals and payments, with sight of gifts and partners. Approving is switched on separately.", privileges: fill({ gifts: "view", partners: "view", proposals: "edit" }, [P.dashboards, P.seeCosts]) },
  { id: "reports", group: "work", name: "Reports and communications", what: "Writes the report templates and the messages to donors, and reads the progress they are written from.", privileges: fill({ gifts: "view", progress: "view", communications: "edit" }) },
  { id: "systems", group: "work", name: "Data and systems", what: "Workflows, rules, benefits and other sources of gifts. Managing people and the CRM connection is switched on separately.", privileges: fill({ gifts: "view", setup: "edit" }, [P.otherSources]) },
  { id: "looks", group: "reach", name: "Looks only", what: "Sees the Dashboard and every area except the Beneficiary register, and changes nothing.", privileges: fill({ gifts: "view", assignment: "view", progress: "view", partners: "view", proposals: "view", communications: "view", setup: "view" }, [P.dashboards]) },
  { id: "dashboard", group: "reach", name: "Dashboard only", what: "Sees the Dashboard's charts and figures and nothing else.", privileges: [P.dashboards] },
];

// Rule: only organisation roles have starting points.
export const startersOf = (type: AccountType): Starter[] => (type === "organisation" ? STARTERS : []);
export const starterById = (type: AccountType, id: unknown): Starter | undefined => startersOf(type).find((s) => s.id === id);

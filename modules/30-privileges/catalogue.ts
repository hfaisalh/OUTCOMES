/**
 * catalogue.ts
 *
 * What it does: the list of privileges OUTCOMES knows (DECISIONS 428): for each account type (organisation, partner, funder) what a role can be allowed to do, the area of the app it belongs to, its name and a plain explanation. It also says what every account of a type always holds, whatever its role.
 * Who calls it: role-sets.ts and actions.ts here, and the Privileges screen of the platform console (app/platform/privileges-page.ts). Depends on: the permission names (app/menu.ts, 13-partner-portal, 29-proposals). Pure.
 * Data flow: nothing in; the fixed list out. A privilege's id is the permission the server already checks, so a switch on the screen is always a real check.
 *
 * Rules:
 * - Rule: a privilege is listed here only when the server enforces it. A finer privilege is added by first adding its check on the server, then one line here.
 * - Rule (DECISIONS 433): the work is in seven areas, each with three privileges that make a level: view, then edit, then delete (DECISIONS 435). The two older broad permissions (view work orders, map frameworks) are no longer privileges; areas.ts reads them for older sign-ins.
 * - Rule: a privilege belongs to one account type. A partner role can never be given an organisation or funder privilege.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { AREAS, areaPerm, STEP_WORDS, STEPS, type AreaStep } from "./areas.js";
import { PARTNER_FIELD, PARTNER_MANAGE, PARTNER_USERS } from "../13-partner-portal/partner-access.js";
import { PARTNER_PERMISSIONS } from "../13-partner-portal/scope.js";
import { FUNDER_APPROVE, FUNDER_PERMISSION, FUNDER_USERS } from "../29-proposals/funder-access.js";

// --- Types ---
export type AccountType = "organisation" | "partner" | "funder";
export const ACCOUNT_TYPES: { id: AccountType; name: string; who: string }[] = [
  { id: "organisation", name: "Organisation", who: "Staff of the organisation. They work across the whole organisation." },
  { id: "partner", name: "Partner", who: "People of an implementing partner. They work in their own partner's records only." },
  { id: "funder", name: "Funder", who: "People of a funder. They see their own funder's proposals only." },
];
export const isAccountType = (x: unknown): x is AccountType => ACCOUNT_TYPES.some((t) => t.id === x);

export interface Privilege {
  id: string; // the permission the server checks
  type: AccountType;
  area: string; // the part of the app it belongs to, the column on the Privileges screen
  name: string;
  what: string; // the explanation shown beside it
  ladder?: { subject: string; name: string; step: AreaStep }; // one of the three steps of a level (view, edit, delete) for one subject; each includes the ones before it
}

// --- The privileges, in the order they are shown and kept ---
export const PRIVILEGES: Privilege[] = [
  // Organisation staff
  // The seven areas of the work, each with a level: view, then edit, then delete (DECISIONS 433, 435)
  ...AREAS.flatMap((a): Privilege[] => STEPS.map((step) => ({ id: areaPerm(a.id, step), type: "organisation" as const, area: "The work", name: `${a.name}: ${STEP_WORDS[step].toLowerCase()}`, what: a[step], ladder: { subject: a.id, name: a.name, step } }))),
  { id: P.dashboards, type: "organisation", area: "Dashboard", name: "See the Dashboard", what: "Open the Dashboard. A person with only this sees the charts and figures and nothing else." },
  { id: P.otherSources, type: "organisation", area: "Data", name: "Other sources", what: "Open Other sources, where gifts that do not come from the CRM are brought in." },
  { id: P.seeCosts, type: "organisation", area: "Money", name: "See partner costs and rates", what: "See what partners are paid: agreements and their rates, the rate on a partner's benefit, and what partners spent. Without it a person still works with partners, and the figures are not sent to them at all. Prices on proposals belong to the Proposals area." },
  { id: P.settings, type: "organisation", area: "Administration", name: "Settings, data and people", what: "The CRM connection and file uploads, the Users page (add, pause and remove people, reset a password), the Organisation page, donor matching, changing proposals, and looking at the app as a partner or a funder." },
  { id: P.approveRelease, type: "organisation", area: "Approvals", name: "Approve", what: "Approve releasing a sponsorship after missed payments, approve an agreement for the organisation, and change and approve proposals." },
  // A partner's people
  { id: PARTNER_FIELD, type: "partner", area: "Delivery", name: "Work with beneficiaries and progress", what: "Add and complete beneficiaries, upload evidence, and record progress and costs." },
  { id: PARTNER_MANAGE, type: "partner", area: "Answers", name: "Answer for the partner", what: "Accept or decline batches, answer agreements and price requests, and edit the partner's profile." },
  { id: PARTNER_USERS, type: "partner", area: "People", name: "Manage the partner's people", what: "Add, pause and remove the partner's own people and choose their roles. Whoever holds this can make another person an Administrator." },
  // A funder's people
  { id: FUNDER_APPROVE, type: "funder", area: "Approvals", name: "Approve proposals", what: "Approve or decline a proposal or an amendment for the funder." },
  { id: FUNDER_USERS, type: "funder", area: "People", name: "Manage the funder's people", what: "Add, pause and remove the funder's own people and choose their roles. Whoever holds this can make another person an Administrator." },
];

export const privilegesOfType = (type: AccountType): Privilege[] => PRIVILEGES.filter((p) => p.type === type);
// The areas of a type, each once, in the order of the list above.
export const areasOf = (type: AccountType): string[] => [...new Set(privilegesOfType(type).map((p) => p.area))];

// --- What every account of a type holds, whatever its role (never a switch) ---
// Rule: an organisation role with no privilege at all cannot open OUTCOMES; with any privilege it can.
export const ALWAYS: Record<AccountType, { permissions: string[]; what: string[] }> = {
  organisation: { permissions: [P.access], what: ["Donor contact details stay in the CRM."] },
  partner: { permissions: PARTNER_PERMISSIONS, what: ["Sees its own partner's work only: its projects, the gifts assigned to it and the beneficiaries it serves.", "Never sees donor contact details, or another partner's records."] },
  funder: { permissions: [P.access, FUNDER_PERMISSION], what: ["Sees its own funder's proposals, their progress and reports, as a donor sees them.", "Never sees partner names, partner prices or another funder's proposals."] },
};

/**
 * areas.ts
 *
 * What it does: the areas of the work and the level a role holds in each (DECISIONS 433, Delete from DECISIONS 435): None, View, Edit or Delete. It names the eight areas (Gifts, Assignment, Progress, Beneficiaries, Partners and projects, Proposals, Donor communications, Setup; Donor communications was part of Setup until DECISIONS 453), gives each its two permissions (view and edit), says which area every change the server accepts belongs to, which area a page belongs to, and answers "may this person view, or edit, this area?".
 * Who calls it: catalogue.ts and role-sets.ts here; the server (http.ts and outcomes-handler.ts, to refuse a change outside a person's areas, and to leave an area's records out of a read); the menu (app/menu.ts, to hide an area's pages). Depends on: nothing. Pure.
 * Data flow: a person's permissions and an area in; yes or no out.
 *
 * Rules:
 * - Rule: each level includes the ones before it: Edit includes View, and Delete includes Edit.
 * - Rule (DECISIONS 435): a change that removes or erases a record needs Delete of its area. It is known by its name: one that holds the word remove, erase, delete or clear.
 * - Rule: a sign-in that carries no area permission at all (one from the CRM, or the automatic work) is read by the two older permissions: "view work orders" sees the six areas of the work, "map frameworks" sees Setup and Donor communications and edits every area. So nothing changes for the CRM until it sends areas.
 * - Rule: a change the list does not name belongs to Partners and projects, where the projects handler answers it.
 * - Rule (DECISIONS 515): Governance is a ninth area, added without changing a saved set: a role saved before it holds None there until an administrator gives it. The Administrator holds every area. An older, broad sign-in sees it only with "map frameworks", as Setup.
 * - Rule (DECISIONS 453): a set of privileges saved while there were seven areas holds for Donor communications what it held for Setup, so nobody gains or loses anything by the split (fromSeven).
 */

export type AreaId = "gifts" | "assignment" | "progress" | "beneficiaries" | "partners" | "proposals" | "communications" | "governance" | "setup";
export type AreaLevel = "none" | "view" | "edit" | "delete";
export type AreaStep = Exclude<AreaLevel, "none">;
export const STEPS: AreaStep[] = ["view", "edit", "delete"]; // least first; each includes the ones before it
export const LEVEL_WORDS: Record<AreaLevel, string> = { none: "None", view: "View only", edit: "Edit", delete: "Edit and delete" };
export const STEP_WORDS: Record<AreaStep, string> = { view: "View", edit: "Edit", delete: "Delete" };

// The two older, broad permissions (app/menu.ts), written here so this file depends on nothing.
export const LEGACY_VIEW = "outcomes.view_work_orders";
export const LEGACY_EDIT = "outcomes.map_frameworks";

// --- The areas, in the order they are shown ---
export const AREAS: { id: AreaId; name: string; view: string; edit: string; delete: string }[] = [
  { id: "gifts", name: "Gifts", view: "The Gifts list, a gift's window, recurring plans, the Audit and Needs attention.", edit: "Exclude or restore a gift, give a gift its benefit, answer whether a plan continues, mark a gift Priority, and mark a Needs attention entry reviewed.", delete: "Take uploaded gifts out again." },
  { id: "assignment", name: "Assignment", view: "Assignment, Confirmation, Allocate and Outcomes: which partner delivers each gift and who it is for.", edit: "Assign gifts and make batches, answer for a partner, allocate and move gifts, and add or remove outcomes.", delete: "Remove an outcome, and clear the older outcome records." },
  { id: "progress", name: "Progress", view: "Progress: the phases of delivery, the evidence, the review and the donor's report.", edit: "Record progress, review a gift, write the report and mark it complete.", delete: "Nothing is removed in Progress today: a step is undone with Edit." },
  { id: "beneficiaries", name: "Beneficiaries", view: "The Beneficiary register and enrolments. Sensitive: it includes children. With None, the register is not sent to this person at all.", edit: "Add, edit, complete and erase a beneficiary, and enrol or end an enrolment.", delete: "Remove a beneficiary added by mistake, and erase a beneficiary's record for good." },
  { id: "partners", name: "Partners and projects", view: "Partners, Projects and their agreements.", edit: "Add and edit partners and projects, their places and their agreements.", delete: "Remove a partner, a project, a cluster, a place or an agreement." },
  { id: "proposals", name: "Proposals", view: "Proposals, funders and their price lists. With None, proposals are not sent to this person at all.", edit: "Make and change proposals, funders and price lists, and record payments. Approving still needs Approve.", delete: "Take a line, a payment term or a price out of a proposal or a price list." },
  { id: "communications", name: "Donor communications", view: "Templates and Communications: what donors are told, to read it.", edit: "Write and change the report templates, build and send the messages to donors, and set who they come from.", delete: "Remove a template or a message." },
  { id: "governance", name: "Governance", view: "Governance: the organisation's standing profile, its protocol, the due diligence library, board mandates and calls for proposal. With None, none of it is sent to this person.", edit: "Fill and confirm the profile, set the protocol, keep due diligence files and record a decision, write a mandate and a call. Signing a mandate still needs the person to be a named signatory.", delete: "Remove a draft mandate or a draft call." },
  { id: "setup", name: "Setup", view: "Workflows, Rules and Benefits, to read them.", edit: "Sort items into categories, change workflows, rules and benefits, the automatic work, the organisation's profile, and load or remove sample data in a sandbox.", delete: "Remove a type or a custom field, and remove the sample data from a sandbox." },
];
export const areaPerm = (area: AreaId, level: AreaStep): string => `outcomes.area.${area}.${level}`;
const isAreaPerm = (p: string): boolean => p.startsWith("outcomes.area.");
// Does this sign-in carry areas of the work at all? One from the CRM, or the automatic work, does not, and is read by the two broad permissions.
export const hasAreas = (perms: string[]): boolean => perms.some(isAreaPerm);

// --- May this person view, edit, or delete in an area? ---
export function canArea(perms: string[], area: AreaId, level: AreaStep): boolean {
  // An older sign-in: the broad permissions cover every area. Setup was only ever open to "map frameworks", so it still is; whoever could change could also remove.
  if (!perms.some(isAreaPerm)) return perms.includes(level !== "view" || area === "setup" || area === "communications" || area === "governance" ? LEGACY_EDIT : LEGACY_VIEW);
  return STEPS.slice(STEPS.indexOf(level)).some((step) => perms.includes(areaPerm(area, step))); // a higher level includes this one
}
export const levelOf = (perms: string[], area: AreaId): AreaLevel => [...STEPS].reverse().find((step) => canArea(perms, area, step)) ?? "none";

// --- The older permissions a set of area permissions stands for ---
// Rule: every existing check of the two broad permissions keeps working: seeing any area counts as "view work orders", editing any as "map frameworks". The area checks then narrow it.
export function withLegacy(areaPerms: string[]): string[] {
  const view = areaPerms.some((p) => isAreaPerm(p)), edit = areaPerms.some((p) => isAreaPerm(p) && !p.endsWith(".view"));
  return [...(view ? [LEGACY_VIEW] : []), ...(edit ? [LEGACY_EDIT] : [])];
}
// The area permissions an older, broad permission stands for, so a role saved before areas keeps exactly what it had.
// Rule: "view work orders" never showed the Setup pages (Templates and Communications were among them), so it gives View of the six areas of the work only; "map frameworks" views, edits and deletes in all eight.
export function fromLegacy(id: string): string[] {
  if (id === LEGACY_VIEW) return AREAS.filter((a) => a.id !== "setup" && a.id !== "communications" && a.id !== "governance").map((a) => areaPerm(a.id, "view"));
  if (id === LEGACY_EDIT) return AREAS.flatMap((a) => STEPS.map((step) => areaPerm(a.id, step))); // whoever could change could also remove
  return [id];
}

// --- Sets saved before Donor communications was its own area ---
// Rule (DECISIONS 453): whatever such a set held for Setup, it holds for Donor communications too. A set saved since says each on its own.
export const AREAS_NOW = 8; // written on a saved set, so one from before Donor communications can be told apart. It stays 8: Governance (DECISIONS 515) needs no such carry-over
export const isOlderSet = (areas: unknown): boolean => typeof areas !== "number" || areas < AREAS_NOW;
export function fromSeven(ids: string[]): string[] {
  const setup = "outcomes.area.setup.";
  return [...ids, ...ids.filter((id) => id.startsWith(setup)).map((id) => `outcomes.area.communications.${id.slice(setup.length)}`)];
}

// --- Which area a change belongs to (the action names of modules/00-platform/outcomes/table.ts) ---
const EXACT: Record<string, AreaId> = {
  "plan-continuation": "gifts", "plan-continuation-many": "gifts", "gift-benefit": "gifts", "gift-priority": "gifts", "sf-remove": "gifts", "donor-matches-save": "gifts", "donor-answer": "gifts",
  "alloc-steps": "assignment", add: "assignment", active: "assignment", "remove-many": "assignment", remove: "assignment", auto: "assignment", move: "assignment", "allocate-in-node": "assignment", "allocate-in-partner": "assignment", "adopt-legacy": "assignment", "clear-legacy": "assignment", "approve-release": "assignment", release: "assignment", "rel-approve": "assignment", "rel-wait": "assignment",
  "ben-erase": "beneficiaries", "ben-area": "beneficiaries",
  "item-icon": "setup", "item-kind": "setup", "item-kinds-accept": "setup", "item-units": "setup", "item-timeline": "setup", "feature-set": "setup", "auto-rule": "setup", "auto-note": "setup", "auto-sweep": "setup", "auto-run": "setup", "ot-starters": "setup",
  "qa-mark": "gifts", "qa-unmark": "gifts", // the testing checklist of a sandbox (DECISIONS 510): anyone who may change gifts may mark a check
  "pcr-save": "partners", "pjf-upload": "partners", "evd-set": "partners", "store-save": "setup", "store-test": "setup", "profile-set": "setup", "set-require-ref": "setup", "set-renewal": "setup", "set-grace": "setup", "set-pay-rule": "setup", "sample-load": "setup", "sample-remove": "setup", "sample-scenario-load": "setup", "sample-scenario-remove": "setup",
};
const PREFIXED: [string, AreaId][] = [["asg-", "assignment"], ["cnf-", "assignment"], ["alc-", "assignment"], ["prg-", "progress"], ["ben-", "beneficiaries"], ["enr-", "beneficiaries"], ["agr-", "partners"], ["prp-", "proposals"], ["kf-", "setup"], ["ot-", "setup"], ["obx-", "communications"], ["tpl-", "communications"], ["sup-", "assignment"], ["gov-", "governance"], ["dry-", "partners"], ["so-", "proposals"], ["dst-", "partners"]];
export function areaOfAction(action: unknown): AreaId {
  if (typeof action !== "string") return "partners";
  return EXACT[action] ?? PREFIXED.find(([p]) => action.startsWith(p))?.[1] ?? "partners";
}
// Rule (DECISIONS 435): a change that takes a record away needs Delete. It is known by a word in its name.
export const isDeleteAction = (action: unknown): boolean => typeof action === "string" && /(^|-)(remove|erase|delete|clear)(-|$)/.test(action);
export const areaName = (area: AreaId): string => AREAS.find((a) => a.id === area)?.name ?? area;

// --- Leaving an area's records out of what a person is sent ---
// Rule (privacy): a person with no view of Beneficiaries is not sent the register or the enrolments, and one with no view of Proposals is not sent the proposals. The pages of the other areas are hidden; their records are needed by the pages that are shown.
export function withoutHiddenAreas<T extends Record<string, unknown>>(body: T, perms: string[]): T {
  const out: Record<string, unknown> = { ...body };
  const emptied = (v: unknown, keys: string[]): unknown => (v && typeof v === "object" ? { ...(v as object), ...Object.fromEntries(keys.map((k) => [k, []])) } : v);
  if (!canArea(perms, "beneficiaries", "view")) { out["beneficiaries"] = emptied(out["beneficiaries"], ["records"]); out["enrolments"] = emptied(out["enrolments"], ["records"]); }
  if (!canArea(perms, "governance", "view")) delete out["governance"]; // Rule (DECISIONS 515): the profile and the due diligence files hold trustees' names and screening results
  if (!canArea(perms, "proposals", "view")) { out["proposals"] = emptied(out["proposals"], ["funders", "records"]); out["sourceOrders"] = emptied(out["sourceOrders"], ["sources", "orders"]); } // Source orders are kept with Proposals (DECISIONS 531)
  return out as T;
}

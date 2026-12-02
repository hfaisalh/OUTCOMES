/**
 * areas.ts
 *
 * What it does: the areas of the work and the level a role holds in each (DECISIONS 433): None, View only or Edit. It names the seven areas (Gifts, Assignment, Progress, Beneficiaries, Partners and projects, Proposals, Setup), gives each its two permissions (view and edit), says which area every change the server accepts belongs to, which area a page belongs to, and answers "may this person view, or edit, this area?".
 * Who calls it: catalogue.ts and role-sets.ts here; the server (http.ts and outcomes-handler.ts, to refuse a change outside a person's areas, and to leave an area's records out of a read); the menu (app/menu.ts, to hide an area's pages). Depends on: nothing. Pure.
 * Data flow: a person's permissions and an area in; yes or no out.
 *
 * Rules:
 * - Rule: Edit includes View. A person who may edit an area can always see it.
 * - Rule: a sign-in that carries no area permission at all (one from the CRM, or the automatic work) is read by the two older permissions: "view work orders" sees the six areas of the work, "map frameworks" sees Setup and edits every area. So nothing changes for the CRM until it sends areas.
 * - Rule: a change the list does not name belongs to Partners and projects, where the projects handler answers it.
 */

export type AreaId = "gifts" | "assignment" | "progress" | "beneficiaries" | "partners" | "proposals" | "setup";
export type AreaLevel = "none" | "view" | "edit";
export const LEVEL_WORDS: Record<AreaLevel, string> = { none: "None", view: "View only", edit: "Edit" };

// The two older, broad permissions (app/menu.ts), written here so this file depends on nothing.
export const LEGACY_VIEW = "outcomes.view_work_orders";
export const LEGACY_EDIT = "outcomes.map_frameworks";

// --- The areas, in the order they are shown ---
export const AREAS: { id: AreaId; name: string; view: string; edit: string }[] = [
  { id: "gifts", name: "Gifts", view: "The Gifts list, a gift's window, recurring plans, the Audit and Needs attention.", edit: "Exclude or restore a gift, give a gift its benefit, answer whether a plan continues, mark a gift Priority, and mark a Needs attention entry reviewed." },
  { id: "assignment", name: "Assignment", view: "Assignment, Confirmation, Allocate and Outcomes: which partner delivers each gift and who it is for.", edit: "Assign gifts and make batches, answer for a partner, allocate and move gifts, and add or remove outcomes." },
  { id: "progress", name: "Progress", view: "Progress: the phases of delivery, the evidence, the review and the donor's report.", edit: "Record progress, review a gift, write the report and mark it complete." },
  { id: "beneficiaries", name: "Beneficiaries", view: "The Beneficiary register and enrolments. Sensitive: it includes children. With None, the register is not sent to this person at all.", edit: "Add, edit, complete and erase a beneficiary, and enrol or end an enrolment." },
  { id: "partners", name: "Partners and projects", view: "Partners, Projects and their agreements.", edit: "Add and edit partners and projects, their places and their agreements." },
  { id: "proposals", name: "Proposals", view: "Proposals, funders and their price lists. With None, proposals are not sent to this person at all.", edit: "Make and change proposals, funders and price lists, and record payments. Approving still needs Approve." },
  { id: "setup", name: "Setup", view: "Workflows, Rules, Benefits, Templates and Communications, to read them.", edit: "Sort items into categories, change workflows, rules, benefits, templates and messages, the automatic work, and load or remove sample data in a sandbox." },
];
export const isAreaId = (x: unknown): x is AreaId => AREAS.some((a) => a.id === x);
export const areaPerm = (area: AreaId, level: "view" | "edit"): string => `outcomes.area.${area}.${level}`;
const isAreaPerm = (p: string): boolean => p.startsWith("outcomes.area.");

// --- May this person view, or edit, an area? ---
export function canArea(perms: string[], area: AreaId, level: "view" | "edit"): boolean {
  // An older sign-in: the broad permissions cover every area. Setup was only ever open to "map frameworks", so it still is.
  if (!perms.some(isAreaPerm)) return perms.includes(level === "edit" || area === "setup" ? LEGACY_EDIT : LEGACY_VIEW);
  return perms.includes(areaPerm(area, "edit")) || (level === "view" && perms.includes(areaPerm(area, "view")));
}
export const levelOf = (perms: string[], area: AreaId): AreaLevel => (canArea(perms, area, "edit") ? "edit" : canArea(perms, area, "view") ? "view" : "none");

// --- The older permissions a set of area permissions stands for ---
// Rule: every existing check of the two broad permissions keeps working: seeing any area counts as "view work orders", editing any as "map frameworks". The area checks then narrow it.
export function withLegacy(areaPerms: string[]): string[] {
  const view = areaPerms.some((p) => isAreaPerm(p)), edit = areaPerms.some((p) => isAreaPerm(p) && p.endsWith(".edit"));
  return [...(view ? [LEGACY_VIEW] : []), ...(edit ? [LEGACY_EDIT] : [])];
}
// The area permissions an older, broad permission stands for, so a role saved before areas keeps exactly what it had.
// Rule: "view work orders" never showed the Setup pages, so it gives View of the six areas of the work and not of Setup; "map frameworks" edits all seven.
export function fromLegacy(id: string): string[] {
  if (id === LEGACY_VIEW) return AREAS.filter((a) => a.id !== "setup").map((a) => areaPerm(a.id, "view"));
  if (id === LEGACY_EDIT) return AREAS.flatMap((a) => [areaPerm(a.id, "view"), areaPerm(a.id, "edit")]);
  return [id];
}

// --- Which area a change belongs to (the action names of modules/00-platform/outcomes/table.ts) ---
const EXACT: Record<string, AreaId> = {
  "plan-continuation": "gifts", "plan-continuation-many": "gifts", "gift-benefit": "gifts", "gift-priority": "gifts", "sf-remove": "gifts", "donor-matches-save": "gifts", "donor-answer": "gifts",
  "alloc-steps": "assignment", add: "assignment", active: "assignment", "remove-many": "assignment", remove: "assignment", auto: "assignment", move: "assignment", "allocate-in-node": "assignment", "allocate-in-partner": "assignment", "adopt-legacy": "assignment", "clear-legacy": "assignment", "approve-release": "assignment", release: "assignment", "rel-approve": "assignment", "rel-wait": "assignment",
  "ben-erase": "beneficiaries", "ben-area": "beneficiaries",
  "item-icon": "setup", "item-kind": "setup", "item-units": "setup", "item-timeline": "setup", "feature-set": "setup", "auto-rule": "setup", "auto-note": "setup", "auto-sweep": "setup", "auto-run": "setup", "ot-starters": "setup",
  "set-require-ref": "setup", "set-renewal": "setup", "set-grace": "setup", "set-pay-rule": "setup", "sample-load": "setup", "sample-remove": "setup", "sample-scenario-load": "setup", "sample-scenario-remove": "setup",
};
const PREFIXED: [string, AreaId][] = [["asg-", "assignment"], ["cnf-", "assignment"], ["alc-", "assignment"], ["prg-", "progress"], ["ben-", "beneficiaries"], ["enr-", "beneficiaries"], ["agr-", "partners"], ["prp-", "proposals"], ["kf-", "setup"], ["ot-", "setup"], ["obx-", "setup"], ["tpl-", "setup"]];
export function areaOfAction(action: unknown): AreaId {
  if (typeof action !== "string") return "partners";
  return EXACT[action] ?? PREFIXED.find(([p]) => action.startsWith(p))?.[1] ?? "partners";
}
export const areaName = (area: AreaId): string => AREAS.find((a) => a.id === area)?.name ?? area;

// --- Leaving an area's records out of what a person is sent ---
// Rule (privacy): a person with no view of Beneficiaries is not sent the register or the enrolments, and one with no view of Proposals is not sent the proposals. The pages of the other areas are hidden; their records are needed by the pages that are shown.
export function withoutHiddenAreas<T extends Record<string, unknown>>(body: T, perms: string[]): T {
  const out: Record<string, unknown> = { ...body };
  const emptied = (v: unknown, keys: string[]): unknown => (v && typeof v === "object" ? { ...(v as object), ...Object.fromEntries(keys.map((k) => [k, []])) } : v);
  if (!canArea(perms, "beneficiaries", "view")) { out["beneficiaries"] = emptied(out["beneficiaries"], ["records"]); out["enrolments"] = emptied(out["enrolments"], ["records"]); }
  if (!canArea(perms, "proposals", "view")) out["proposals"] = emptied(out["proposals"], ["funders", "records"]);
  return out as T;
}

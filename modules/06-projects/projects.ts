/**
 * projects.ts
 *
 * What it does: projects, the structure each one defines for itself (levels such as Branch, Block, Class), the places in
 * that structure (nodes), the types of beneficiary (child, teacher, warden) and where each lives, and the roll-up of how
 * full each place is. The beneficiaries themselves are the outcomes of Module 5, tied to a node (DECISIONS 65).
 * Who calls it: the Projects page (app/) and the /api/projects endpoint (modules/00-platform/handlers.ts).
 * Depends on: Module 5 (outcomes, fill) and Module 2 (framework templates). Pure functions: no database, no screen.
 *
 * Rules:
 * - A partner defines its own levels. The first level is the place (a branch, a site: a partner may have many). Other levels sit under it as ways of
 *   grouping people inside a place, such as Class, House or School. They are not a chain: a child can be in a class and a house at once (DECISIONS 71).
 * - A node is one place in the structure (Lahore, Block A, Class 5A) at one level, under a node of the parent level.
 * - A beneficiary type says which level its beneficiaries belong to (usually the place), which groupings apply to them (Class, House), and which framework
 *   sponsors them. A beneficiary belongs to one place and to at most one group of each grouping that applies. Two types in one project should not share a framework, or a gift for one could land on the other (a warning is given).
 * - Beneficiaries are added in numbers to a node of the right level, as dummy numbered records for now (profile fields come later).
 * - Nothing is changed in place: every function returns a new value.
 */

// Each subject has its own file. This one stays the single place the rest of the app imports from.
export * from "./model.js";
export * from "./structure.js";
export * from "./places.js";
export * from "./placing.js";
export * from "./partner-profile.js";
export * from "./requests.js";
export * from "./allocation-summary.js";
export * from "./gift-projects.js";

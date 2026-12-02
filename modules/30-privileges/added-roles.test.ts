/**
 * added-roles.test.ts
 *
 * What it does: tests added roles and the two layers of saved roles (DECISIONS 430): the platform's standard roles, and an organisation's own changes and roles over them. Invented roles only.
 * Who calls it: vitest. Depends on: actions.ts, role-sets.ts and the built-in roles.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { PARTNER_FIELD, PARTNER_MANAGE, partnerPermsFor } from "../13-partner-portal/partner-access";
import { FUNDER_APPROVE } from "../29-proposals/funder-access";
import { applyPrivilegeAction, MAX_ADDED, type Around } from "./actions";
import { addedIdsOf, permsFor, roleChoices, roleIdOf, roleSetsOf, type SavedPrivileges } from "./role-sets";

const act = (saved: SavedPrivileges | undefined, raw: Record<string, unknown>, around: Around = {}): SavedPrivileges => { const r = applyPrivilegeAction(saved, raw, around); if ("error" in r) throw new Error(r.error); return r.value; };
const refusal = (saved: SavedPrivileges | undefined, raw: Record<string, unknown>, around: Around = {}): string => { const r = applyPrivilegeAction(saved, raw, around); return "error" in r ? r.error : ""; };
const ORG: Around = { mark: "o" };

describe("adding a role", () => {
  it("adds an empty role with an id that says who added it", () => {
    const saved = act(undefined, { op: "add", type: "organisation", name: "  Finance   reviewer " }, ORG);
    expect(saved).toEqual({ added: { organisation: [{ id: "o-finance-reviewer", name: "Finance reviewer" }] } });
    expect(act(undefined, { op: "add", type: "partner", name: "Auditor" }).added?.partner?.[0]?.id).toBe("p-auditor");
    const role = roleSetsOf("organisation", saved).find((r) => r.id === "o-finance-reviewer");
    expect(role).toMatchObject({ privileges: [], added: true, own: true, changed: false, locked: false });
    expect(permsFor("organisation", "o-finance-reviewer", saved)).toEqual([]); // nothing until a privilege is switched on
  });
  it("can start from another role's privileges, and is then set like any role", () => {
    const saved = act(undefined, { op: "add", type: "organisation", name: "Country lead", from: "manager" }, ORG);
    expect(permsFor("organisation", "o-country-lead", saved)).toEqual(permsFor("organisation", "manager"));
    const less = act(saved, { op: "set", type: "organisation", role: "o-country-lead", privilege: P.approveRelease, on: false }, ORG);
    expect(permsFor("organisation", "o-country-lead", less)).not.toContain(P.approveRelease);
    expect(permsFor("organisation", "manager", less)).toContain(P.approveRelease); // the role it started from is untouched
  });
  it("refuses no name, a name already used in its type, an unknown role to start from, and more than the limit", () => {
    expect(refusal(undefined, { op: "add", type: "funder", name: " " })).toBe("Give the role a name.");
    expect(refusal(undefined, { op: "add", type: "funder", name: "manager" })).toBe("A role of this type already has that name.");
    expect(refusal(undefined, { op: "add", type: "funder", name: "Board", from: "who" })).toBe("The role to start from was not found.");
    let saved: SavedPrivileges = {};
    for (let i = 0; i < MAX_ADDED; i++) saved = act(saved, { op: "add", type: "funder", name: `Role ${i}` });
    expect(refusal(saved, { op: "add", type: "funder", name: "One more" })).toContain("at most");
  });
  it("gives two roles with names that make the same id different ids", () => {
    const one = act(undefined, { op: "add", type: "partner", name: "Field lead" }, ORG);
    const two = act(one, { op: "add", type: "partner", name: "Field-lead" }, ORG);
    expect(two.added?.partner?.map((a) => a.id)).toEqual(["o-field-lead", "o-field-lead-2"]);
  });
});

describe("renaming and removing a role", () => {
  const saved = act(undefined, { op: "add", type: "partner", name: "Auditor", from: "field" }, ORG);
  it("renames a role added here, and not to a name in use", () => {
    expect(act(saved, { op: "rename", type: "partner", role: "o-auditor", name: "External auditor" }, ORG).added?.partner?.[0]).toEqual({ id: "o-auditor", name: "External auditor" });
    expect(refusal(saved, { op: "rename", type: "partner", role: "o-auditor", name: "Viewer" }, ORG)).toBe("A role of this type already has that name.");
  });
  it("removes it with its privileges, but not while anyone holds it", () => {
    expect(act(saved, { op: "remove", type: "partner", role: "o-auditor" }, ORG)).toEqual({});
    expect(refusal(saved, { op: "remove", type: "partner", role: "o-auditor" }, { ...ORG, holders: () => 2 })).toBe("2 people hold this role. Give them another role first.");
  });
  it("never renames or removes a built-in role, and has no usual set for an added one", () => {
    expect(refusal(saved, { op: "remove", type: "partner", role: "viewer" }, ORG)).toBe("Only a role added here can be renamed or removed here.");
    expect(refusal(saved, { op: "rename", type: "partner", role: "field", name: "Worker" }, ORG)).toBe("Only a role added here can be renamed or removed here.");
    expect(refusal(saved, { op: "reset", type: "partner", role: "o-auditor" }, ORG)).toBe("A role added here has no usual set to go back to.");
  });
  it("reads a removed role as the least of its type, never the Administrator", () => {
    expect(roleIdOf("partner", "o-gone")).toBe("viewer");
    expect(permsFor("partner", "o-gone")).toEqual(partnerPermsFor("viewer"));
    expect(permsFor("funder", "o-gone")).not.toContain(FUNDER_APPROVE);
    expect(permsFor("organisation", "o-gone")).toEqual([]);
  });
});

describe("the platform's roles and an organisation's own", () => {
  const platform = act(act(undefined, { op: "set", type: "partner", role: "viewer", privilege: PARTNER_FIELD, on: true }), { op: "add", type: "partner", name: "Monitor" });
  it("gives every organisation the platform's set and its added roles", () => {
    expect(permsFor("partner", "viewer", platform, {})).toContain(PARTNER_FIELD);
    expect(roleSetsOf("partner", platform, {}).find((r) => r.id === "p-monitor")).toMatchObject({ added: true, own: false });
  });
  it("lets an organisation's own set win in that organisation only, and marks it changed against the platform's", () => {
    const org = act(undefined, { op: "set", type: "partner", role: "viewer", privilege: PARTNER_MANAGE, on: true }, { ...ORG, below: platform });
    expect(permsFor("partner", "viewer", platform, org)).toEqual([...partnerPermsFor("viewer"), PARTNER_FIELD, PARTNER_MANAGE]);
    expect(permsFor("partner", "viewer", platform, {})).not.toContain(PARTNER_MANAGE);
    const role = roleSetsOf("partner", platform, org).find((r) => r.id === "viewer");
    expect(role).toMatchObject({ changed: true, usual: [PARTNER_FIELD] });
    expect(act(org, { op: "reset", type: "partner", role: "viewer" }, { ...ORG, below: platform })).toEqual({}); // back to the platform's
  });
  it("lets an organisation set a standard added role but not rename or remove it", () => {
    const around = { ...ORG, below: platform };
    expect(permsFor("partner", "p-monitor", platform, act(undefined, { op: "set", type: "partner", role: "p-monitor", privilege: PARTNER_FIELD, on: true }, around))).toContain(PARTNER_FIELD);
    expect(refusal(undefined, { op: "remove", type: "partner", role: "p-monitor" }, around)).toBe("Only a role added here can be renamed or removed here.");
    expect(refusal(undefined, { op: "add", type: "partner", name: "monitor" }, around)).toBe("A role of this type already has that name.");
  });
  it("lists the added roles a person can be given, and says what each role holds", () => {
    const org = act(undefined, { op: "add", type: "organisation", name: "Finance reviewer", from: "viewer" }, { ...ORG, below: platform });
    expect(addedIdsOf(platform, org)).toEqual({ organisation: ["o-finance-reviewer"], partner: ["p-monitor"], funder: [] });
    const choices = roleChoices("organisation", platform, org);
    expect(choices.find((c) => c.id === "o-finance-reviewer")?.what).toBe("See the Dashboard.");
    expect(choices.find((c) => c.id === "admin")?.what).toBe("Everything, always.");
    expect(roleChoices("partner", platform, org).find((c) => c.id === "p-monitor")?.what).toBe("Sees the work and changes nothing.");
  });
});

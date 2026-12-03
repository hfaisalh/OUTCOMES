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
import { addedIdsOf, adminOnly, permsFor, roleChoices, roleIdOf, roleSetsOf, STANDARD_ROLE_IDS, type SavedPrivileges } from "./role-sets";
import { STARTERS, starterById } from "./starters";
import { areaPerm, levelOf } from "./areas";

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
  it("renames and removes a partner's or a funder's standard role too, never its Administrator, and has no usual set for an added one (DECISIONS 455)", () => {
    expect(act(saved, { op: "rename", type: "partner", role: "field", name: "Worker" }, ORG).renamed).toEqual({ partner: { field: "Worker" } });
    const gone = act(saved, { op: "remove", type: "partner", role: "viewer" }, ORG);
    expect(gone.hidden).toEqual({ partner: ["viewer"] });
    expect(permsFor("partner", "viewer", gone)).toEqual(partnerPermsFor("viewer")); // a person left on it still sees their partner's work and changes nothing
    expect(refusal(saved, { op: "remove", type: "partner", role: "admin" }, ORG)).toBe("The Administrator always holds every privilege, so nobody can be locked out.");
    expect(refusal(saved, { op: "remove", type: "funder", role: "manager" }, { ...ORG, holders: () => 1 })).toBe("1 person holds this role. Give them another role first.");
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
    expect(refusal(undefined, { op: "remove", type: "partner", role: "p-monitor" }, around)).toBe("This role can only have what it holds changed.");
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

describe("only the Administrator is fixed (DECISIONS 454)", () => {
  const names = (saved: SavedPrivileges | undefined, ...below: SavedPrivileges[]) => roleSetsOf("organisation", ...below, saved).map((r) => r.name);
  it("starts a new organisation with the Administrator only, and its standard roles give nothing", () => {
    expect(names(adminOnly())).toEqual(["Organisation administrator"]);
    expect(STANDARD_ROLE_IDS).toEqual(["manager", "gifts", "agent", "viewer"]);
    expect(permsFor("organisation", "manager", adminOnly())).toEqual([]);
    expect(permsFor("organisation", "admin", adminOnly())).toContain(P.settings);
  });
  it("lets an organisation rename a standard role, keeping its id so the people who hold it keep it", () => {
    const saved = act(undefined, { op: "rename", type: "organisation", role: "manager", name: "Head of programmes" }, ORG);
    expect(saved).toEqual({ renamed: { organisation: { manager: "Head of programmes" } } });
    expect(roleSetsOf("organisation", saved).find((r) => r.id === "manager")).toMatchObject({ name: "Head of programmes", editable: true, own: false });
    expect(act(saved, { op: "rename", type: "organisation", role: "manager", name: "Fulfilment manager" }, ORG)).toEqual({}); // its standard name again: nothing is kept
    expect(refusal(saved, { op: "rename", type: "organisation", role: "gifts", name: "head of programmes" }, ORG)).toBe("A role of this type already has that name.");
  });
  it("lets an organisation remove a standard role once nobody holds it, and never the Administrator", () => {
    const held: Around = { ...ORG, holders: (_t, role) => (role === "agent" ? 2 : 0) };
    expect(refusal(undefined, { op: "remove", type: "organisation", role: "agent" }, held)).toBe("2 people hold this role. Give them another role first.");
    expect(refusal(undefined, { op: "remove", type: "organisation", role: "admin" }, held)).toBe("The Administrator always holds every privilege, so nobody can be locked out.");
    const changed = act(act(undefined, { op: "level", type: "organisation", role: "viewer", subject: "gifts", level: "view" }, ORG), { op: "rename", type: "organisation", role: "viewer", name: "Trustee" }, ORG);
    const gone = act(changed, { op: "remove", type: "organisation", role: "viewer" }, held);
    expect(gone).toEqual({ hidden: { organisation: ["viewer"] } }); // its changes and its name go with it
    expect(names(gone)).not.toContain("Trustee");
    expect(roleSetsOf("organisation", gone).map((r) => r.id)).toEqual(["admin", "manager", "gifts", "agent"]);
  });
  it("keeps a role the platform removed out of every organisation, and the rest of a layer when a role is added", () => {
    const platform = { hidden: { organisation: ["gifts"] } };
    const org = act(adminOnly(), { op: "add", type: "organisation", name: "Programme officer", start: "programmes" }, { ...ORG, below: platform });
    expect(org.hidden).toEqual({ organisation: STANDARD_ROLE_IDS });
    expect(names(org, platform)).toEqual(["Organisation administrator", "Programme officer"]);
  });
});

describe("starting points for a new role (DECISIONS 454)", () => {
  it("fills a new role in from the kind of work the person does", () => {
    const saved = act(adminOnly(), { op: "add", type: "organisation", name: "Donor care officer", start: "donor-care" }, ORG);
    const role = roleSetsOf("organisation", saved).find((r) => r.id === "o-donor-care-officer")!;
    const level = (area: Parameters<typeof levelOf>[1]) => levelOf([P.access, ...role.privileges], area);
    expect([level("gifts"), level("communications"), level("progress"), level("beneficiaries"), level("setup")]).toEqual(["edit", "edit", "view", "none", "none"]);
    expect(role.privileges).toContain(P.dashboards);
    expect(role).toMatchObject({ own: true, editable: true });
  });
  it("copies a role that exists, and refuses a starting point it does not know or one for a partner", () => {
    const first = act(adminOnly(), { op: "add", type: "organisation", name: "Finance", start: "finance" }, ORG);
    const both = act(first, { op: "add", type: "organisation", name: "Finance lead", from: "o-finance" }, ORG);
    const of = (id: string) => roleSetsOf("organisation", both).find((r) => r.id === id)?.privileges;
    expect(of("o-finance-lead")).toEqual(of("o-finance"));
    expect(refusal(first, { op: "add", type: "organisation", name: "X role", start: "nonsense" }, ORG)).toBe("That starting point was not found.");
    expect(refusal(undefined, { op: "add", type: "partner", name: "X role", start: "finance" }, ORG)).toBe("That starting point was not found.");
  });
  it("never gives Approve, Settings and people, or Delete by accident, and the Beneficiary register only where it is the job", () => {
    for (const s of STARTERS) {
      expect(s.privileges).not.toContain(P.approveRelease);
      expect(s.privileges).not.toContain(P.settings);
      expect(s.privileges.some((p) => p.endsWith(".delete"))).toBe(false);
      expect(s.what.length).toBeGreaterThan(30);
    }
    expect(STARTERS.filter((s) => s.privileges.includes(areaPerm("beneficiaries", "view"))).map((s) => s.id)).toEqual(["programmes", "safeguarding"]);
    expect(starterById("organisation", "dashboard")?.privileges).toEqual([P.dashboards]);
  });
});

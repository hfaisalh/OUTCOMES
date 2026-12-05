/**
 * privileges.test.ts
 *
 * What it does: tests roles as sets of privileges (DECISIONS 428): the catalogue, what each role holds, what a person signs in with, and the changes the OUTCOMES administrator can make. Invented changes only.
 * Who calls it: vitest. Depends on: catalogue.ts, role-sets.ts, actions.ts and the built-in roles they read.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { roleById } from "../00-platform/roles";
import { PARTNER_FIELD, PARTNER_MANAGE, PARTNER_USERS, partnerPermsFor } from "../13-partner-portal/partner-access";
import { FUNDER_APPROVE, FUNDER_USERS, funderPermsFor } from "../29-proposals/funder-access";
import { applyPrivilegeAction } from "./actions";
import { ACCOUNT_TYPES, areasOf, PRIVILEGES, privilegesOfType } from "./catalogue";
import { levelOf } from "./areas";
import { permsFor, roleSetsOf, type SavedPrivileges } from "./role-sets";

const set = (saved: SavedPrivileges | undefined, type: string, role: string, privilege: string, on: boolean) => applyPrivilegeAction(saved, { op: "set", type, role, privilege, on });
const value = (r: ReturnType<typeof applyPrivilegeAction>): SavedPrivileges => { if ("error" in r) throw new Error(r.error); return r.value; };

describe("the catalogue of privileges", () => {
  it("gives every privilege one account type, an area, a name and an explanation, with no id twice", () => {
    expect(new Set(PRIVILEGES.map((p) => p.id)).size).toBe(PRIVILEGES.length);
    for (const p of PRIVILEGES) { expect(p.name).not.toBe(""); expect(p.what.length).toBeGreaterThan(20); expect(ACCOUNT_TYPES.some((t) => t.id === p.type)).toBe(true); }
  });
  it("covers every permission the organisation's roles use, the two broad ones as the eight areas of the work (decisions 433, 453)", () => {
    const ids = privilegesOfType("organisation").map((p) => p.id);
    for (const p of [P.dashboards, P.otherSources, P.settings, P.approveRelease]) expect(ids).toContain(p);
    expect(ids).not.toContain(P.viewWorkOrders);
    expect(ids.filter((id) => id.startsWith("outcomes.area.")).length).toBe(27); // nine areas (Governance since decision 515), each view, edit and delete
  });
  it("lists a type's areas once each, in order", () => {
    expect(areasOf("organisation")).toEqual(["The work", "Dashboard", "Data", "Money", "Administration", "Approvals"]);
    expect(areasOf("partner")).toEqual(["Delivery", "Answers", "People"]);
    expect(areasOf("funder")).toEqual(["Approvals", "People"]);
  });
});

describe("what a person signs in with, when nothing was changed", () => {
  it("is what each built-in role held before roles could be changed, the work now said area by area", () => {
    for (const id of ["admin", "manager", "gifts", "agent", "viewer", "none"]) {
      const perms = permsFor("organisation", id);
      for (const p of roleById(id).permissions) expect(perms).toContain(p); // every older permission is still there, so every older check still passes
      expect(perms.filter((p) => !p.startsWith("outcomes.area.")).sort()).toEqual([...roleById(id).permissions].sort());
    }
    expect(levelOf(permsFor("organisation", "agent"), "gifts")).toBe("view");
    expect(levelOf(permsFor("organisation", "agent"), "setup")).toBe("none"); // a view-only role never saw the Setup pages
    expect(levelOf(permsFor("organisation", "gifts"), "setup")).toBe("delete"); // a role that could change could also remove
    expect(levelOf(permsFor("organisation", "viewer"), "gifts")).toBe("none");
    for (const id of ["admin", "field", "viewer"]) expect(permsFor("partner", id)).toEqual(partnerPermsFor(id));
    for (const id of ["admin", "programmes", "manager", "compliance"]) expect(permsFor("funder", id)).toEqual(funderPermsFor(id, P.access));
  });
  it("reads an unknown or older role as each type always has", () => {
    expect(permsFor("organisation", "who")).toEqual([]);
    expect(permsFor("partner", undefined)).toEqual(partnerPermsFor("admin")); // a partner account made before roles
    expect(permsFor("funder", "approver")).toEqual(funderPermsFor("programmes", P.access));
    expect(permsFor("funder", "who")).not.toContain(FUNDER_APPROVE);
  });
});

describe("changing a role's privileges", () => {
  it("switches one privilege off for a role, and only that role signs in without it", () => {
    const saved = value(set(undefined, "funder", "manager", FUNDER_APPROVE, false));
    expect(permsFor("funder", "manager", saved)).not.toContain(FUNDER_APPROVE);
    expect(permsFor("funder", "programmes", saved)).toContain(FUNDER_APPROVE);
    expect(roleSetsOf("funder", saved).find((r) => r.id === "manager")?.changed).toBe(true);
  });
  it("switches a privilege on, kept in the catalogue's order", () => {
    const saved = value(set(undefined, "partner", "viewer", PARTNER_MANAGE, true));
    const more = value(set(saved, "partner", "viewer", PARTNER_FIELD, true));
    expect(roleSetsOf("partner", more).find((r) => r.id === "viewer")?.privileges).toEqual([PARTNER_FIELD, PARTNER_MANAGE]);
  });
  it("says what changed, for the change log", () => {
    const r = set(undefined, "organisation", "agent", P.approveRelease, true);
    expect("note" in r && r.note).toBe('Organisation, Fulfilment agent: "Approve" switched on');
  });
  it("stops keeping a role as changed once it is back to its usual set, by switch or by reset", () => {
    const off = value(set(undefined, "funder", "manager", FUNDER_APPROVE, false));
    expect(value(set(off, "funder", "manager", FUNDER_APPROVE, true))).toEqual({});
    expect(value(applyPrivilegeAction(off, { op: "reset", type: "funder", role: "manager" }))).toEqual({});
  });
  it("gives an organisation role with every privilege switched off nothing at all, not even opening Amal Platform", () => {
    const saved = value(set(undefined, "organisation", "viewer", P.dashboards, false));
    expect(permsFor("organisation", "viewer", saved)).toEqual([]);
  });
});

describe("what cannot be changed", () => {
  it("refuses any change to an Administrator, of every type", () => {
    for (const [type, privilege] of [["organisation", P.settings], ["partner", PARTNER_USERS], ["funder", FUNDER_USERS]] as const) {
      const r = set(undefined, type, "admin", privilege, false);
      expect("error" in r && r.error).toContain("Administrator always holds every privilege");
    }
  });
  it("keeps the Administrator on everything even if a saved change says otherwise", () => {
    const forged: SavedPrivileges = { roles: { partner: { admin: [] } } };
    expect(permsFor("partner", "admin", forged)).toEqual(partnerPermsFor("admin"));
  });
  it("refuses a privilege of another account type, and ignores one found in the saved changes", () => {
    const r = set(undefined, "partner", "viewer", P.settings, true);
    expect("error" in r && r.error).toBe("That privilege does not belong to this type of account.");
    const forged: SavedPrivileges = { roles: { partner: { viewer: [P.settings, FUNDER_APPROVE, PARTNER_FIELD] } } };
    expect(permsFor("partner", "viewer", forged)).toEqual([...partnerPermsFor("viewer"), PARTNER_FIELD]);
  });
  it("refuses an unknown type, role or change", () => {
    expect("error" in set(undefined, "donor", "admin", P.settings, true)).toBe(true);
    expect("error" in set(undefined, "funder", "who", FUNDER_APPROVE, true)).toBe(true);
    expect("error" in applyPrivilegeAction(undefined, { op: "rename", type: "funder", role: "manager" })).toBe(true);
    expect("error" in applyPrivilegeAction(undefined, { op: "set", type: "funder", role: "manager", privilege: FUNDER_APPROVE, on: "yes" })).toBe(true);
  });
});

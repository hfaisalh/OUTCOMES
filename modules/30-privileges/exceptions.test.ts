/**
 * exceptions.test.ts
 *
 * What it does: tests a person's own exceptions to their role (DECISIONS 431): what they hold in the end, where each privilege comes from, and setting and clearing an exception. Invented people only.
 * Who calls it: vitest. Depends on: exceptions.ts and the roles it reads.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { PARTNER_FIELD, partnerPermsFor } from "../13-partner-portal/partner-access";
import { FUNDER_APPROVE, FUNDER_USERS } from "../29-proposals/funder-access";
import { areaPerm, levelOf } from "./areas";
import { accessRows, areaAccess, exceptionCount, permsForPerson, setAreaException, setException, type Exceptions } from "./exceptions";
import { permsFor } from "./role-sets";

const set = (type: "organisation" | "partner" | "funder", role: string, ex: Exceptions | undefined, privilege: string, state: string): Exceptions => { const r = setException(type, role, ex, privilege, state); if ("error" in r) throw new Error(r.error); return r.value; };

describe("a person's exceptions to their role", () => {
  it("holds exactly the role when there are none", () => {
    expect(permsForPerson("organisation", "agent", undefined)).toEqual(permsFor("organisation", "agent"));
    expect(permsForPerson("partner", "field", {})).toEqual(partnerPermsFor("field"));
  });
  it("adds a privilege the role lacks and removes one it has, for this person only", () => {
    const ex = set("organisation", "agent", set("organisation", "agent", undefined, P.approveRelease, "on"), P.dashboards, "off");
    expect(ex).toEqual({ grant: [P.approveRelease], deny: [P.dashboards], exAreas: 8 });
    const perms = permsForPerson("organisation", "agent", ex);
    expect(perms).toContain(P.approveRelease);
    expect(perms).not.toContain(P.dashboards);
    expect(perms).toContain(P.viewWorkOrders); // the rest of the role stays
    expect(exceptionCount("organisation", "agent", ex)).toBe(2);
  });
  it("says where each privilege comes from", () => {
    const { role, rows } = accessRows("funder", "manager", { deny: [FUNDER_APPROVE] });
    expect(role?.name).toBe("Manager");
    expect(rows.find((r) => r.privilege.id === FUNDER_APPROVE)).toMatchObject({ fromRole: true, state: "off", on: false });
    expect(rows.find((r) => r.privilege.id === FUNDER_USERS)).toMatchObject({ fromRole: false, state: "role", on: false });
  });
  it("clears an exception, so the person follows the role again", () => {
    expect(set("funder", "manager", { deny: [FUNDER_APPROVE] }, FUNDER_APPROVE, "role")).toEqual({});
    expect(set("funder", "manager", { deny: [FUNDER_APPROVE] }, FUNDER_APPROVE, "on")).toEqual({ grant: [FUNDER_APPROVE], exAreas: 8 });
  });
  it("lets a person with a role that holds nothing open AMAL Platform once given one privilege", () => {
    expect(permsForPerson("organisation", "none", { grant: [P.dashboards] })).toEqual([P.access, P.dashboards]);
  });
  it("follows a role changed by the organisation, and keeps the exception on top", () => {
    const org = { roles: { partner: { viewer: [PARTNER_FIELD] } } };
    expect(permsForPerson("partner", "viewer", undefined, {}, org)).toContain(PARTNER_FIELD);
    expect(permsForPerson("partner", "viewer", { deny: [PARTNER_FIELD] }, {}, org)).toEqual(partnerPermsFor("viewer"));
  });
});

describe("what an exception cannot do", () => {
  it("never changes an Administrator, even if exceptions are found on the account", () => {
    const r = setException("organisation", "admin", undefined, P.settings, "off");
    expect("error" in r && r.error).toContain("no exceptions");
    expect(permsForPerson("organisation", "admin", { deny: [P.settings] })).toEqual(permsFor("organisation", "admin"));
    expect(exceptionCount("organisation", "admin", { deny: [P.settings] })).toBe(0);
  });
  it("never gives a privilege of another account type", () => {
    const r = setException("partner", "viewer", undefined, P.settings, "on");
    expect("error" in r && r.error).toBe("That privilege does not belong to this type of account.");
    expect(permsForPerson("partner", "viewer", { grant: [P.settings, FUNDER_APPROVE] })).toEqual(partnerPermsFor("viewer"));
  });
  it("refuses a state that is not one of the three", () => {
    expect("error" in setException("funder", "manager", undefined, FUNDER_APPROVE, "maybe")).toBe(true);
  });
});

describe("one person's level for an area (decision 435)", () => {
  const area = (role: string, ex: Exceptions | undefined, subject: string, level: string): Exceptions => { const r = setAreaException("organisation", role, ex, subject, level); if ("error" in r) throw new Error(r.error); return r.value; };
  it("gives a person more than their role in one area, and counts it once", () => {
    const ex = area("agent", undefined, "proposals", "edit"); // the agent views; this person edits proposals, without deleting
    const perms = permsForPerson("organisation", "agent", ex);
    expect(levelOf(perms, "proposals")).toBe("edit");
    expect(levelOf(perms, "gifts")).toBe("view");
    expect(ex.deny).toEqual([areaPerm("proposals", "delete")]);
    expect(exceptionCount("organisation", "agent", ex)).toBe(1);
  });
  it("gives a person less than their role, down to none", () => {
    const perms = permsForPerson("organisation", "gifts", area("gifts", undefined, "beneficiaries", "none"));
    expect(levelOf(perms, "beneficiaries")).toBe("none");
    expect(levelOf(perms, "gifts")).toBe("delete");
  });
  it("says for each area what the role gives, whether the person has their own level, and the result", () => {
    const rows = accessRows("organisation", "agent", area("agent", undefined, "proposals", "delete")).rows;
    expect(areaAccess(rows).find((a) => a.subject === "proposals")).toEqual({ subject: "proposals", name: "Proposals", fromRole: "view", set: true, level: "delete" });
    expect(areaAccess(rows).find((a) => a.subject === "gifts")).toMatchObject({ fromRole: "view", set: false, level: "view" });
  });
  it("puts the person back on their role, and refuses an Administrator, an unknown area and an unknown level", () => {
    expect(area("agent", area("agent", undefined, "proposals", "edit"), "proposals", "role")).toEqual({});
    expect("error" in setAreaException("organisation", "admin", undefined, "gifts", "none")).toBe(true);
    expect("error" in setAreaException("organisation", "agent", undefined, "payroll", "edit")).toBe(true);
    expect("error" in setAreaException("organisation", "agent", undefined, "gifts", "shred")).toBe(true);
  });
});


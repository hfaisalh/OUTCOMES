/**
 * areas.test.ts
 *
 * What it does: tests the areas of the work and their levels (DECISIONS 433): None, View only and Edit for each of the seven areas, how an older sign-in is read, which area each change belongs to, what is left out of a read, and setting a role's level. Invented roles only.
 * Who calls it: vitest. Depends on: areas.ts, actions.ts, role-sets.ts, exceptions.ts and the menu.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P, visibleMenu } from "../../app/menu";
import { applyPrivilegeAction } from "./actions";
import { areaOfAction, areaPerm, AREAS, canArea, fromSeven, isDeleteAction, isOlderSet, levelOf, withoutHiddenAreas } from "./areas";
import { permsForPerson } from "./exceptions";
import { permsFor, roleSetsOf, type SavedPrivileges } from "./role-sets";

const level = (saved: SavedPrivileges | undefined, role: string, subject: string, to: string): SavedPrivileges => { const r = applyPrivilegeAction(saved, { op: "level", type: "organisation", role, subject, level: to }); if ("error" in r) throw new Error(r.error); return r.value; };
const pages = (perms: string[]) => visibleMenu(perms).map((m) => m.id);

describe("the levels of an area", () => {
  it("has nine areas, and Edit includes View", () => {
    expect(AREAS.map((a) => a.id)).toEqual(["gifts", "assignment", "progress", "beneficiaries", "partners", "proposals", "communications", "governance", "setup"]);
    const perms = [P.access, areaPerm("gifts", "edit"), areaPerm("progress", "view")];
    expect(levelOf(perms, "gifts")).toBe("edit");
    expect(canArea(perms, "gifts", "view")).toBe(true);
    expect(levelOf(perms, "progress")).toBe("view");
    expect(levelOf(perms, "beneficiaries")).toBe("none");
  });
  it("reads an older sign-in by its two broad permissions, exactly as before", () => {
    const viewer = [P.access, P.viewWorkOrders], editor = [P.access, P.viewWorkOrders, P.mapFrameworks];
    expect(levelOf(viewer, "gifts")).toBe("view");
    expect(levelOf(viewer, "setup")).toBe("none"); // Setup was only ever open to "map frameworks"
    for (const a of AREAS) expect(levelOf(editor, a.id)).toBe("delete"); // whoever could change could also remove
    expect(levelOf([P.access, P.dashboards], "gifts")).toBe("none");
  });
});

describe("setting a role's level", () => {
  it("sets None, View only or Edit for one area and leaves the others", () => {
    const saved = level(level(undefined, "agent", "gifts", "edit"), "agent", "beneficiaries", "none");
    const perms = permsFor("organisation", "agent", saved);
    expect(levelOf(perms, "gifts")).toBe("edit");
    expect(levelOf(perms, "beneficiaries")).toBe("none");
    expect(levelOf(perms, "progress")).toBe("view");
    expect(perms).toContain(P.mapFrameworks); // editing any area keeps the older checks passing
    expect(level(saved, "agent", "gifts", "view")).not.toEqual({});
    expect(level(level(saved, "agent", "gifts", "view"), "agent", "beneficiaries", "view")).toEqual({}); // back to its usual set
  });
  it("gives a role with no area at all neither of the older permissions", () => {
    let saved: SavedPrivileges | undefined;
    for (const a of AREAS) saved = level(saved, "agent", a.id, "none");
    const perms = permsFor("organisation", "agent", saved);
    expect(perms).not.toContain(P.viewWorkOrders);
    expect(perms).toContain(P.dashboards);
  });
  it("refuses an unknown area or level, and the Administrator", () => {
    expect("error" in applyPrivilegeAction(undefined, { op: "level", type: "organisation", role: "agent", subject: "payroll", level: "edit" })).toBe(true);
    expect("error" in applyPrivilegeAction(undefined, { op: "level", type: "organisation", role: "agent", subject: "gifts", level: "shred" })).toBe(true);
    expect("error" in applyPrivilegeAction(undefined, { op: "level", type: "organisation", role: "admin", subject: "gifts", level: "none" })).toBe(true);
  });
  it("reads a role saved before the areas as the areas it stood for", () => {
    const old: SavedPrivileges = { roles: { organisation: { viewer: [P.viewWorkOrders, P.dashboards] } } };
    const set = roleSetsOf("organisation", old).find((r) => r.id === "viewer");
    expect(set?.privileges).toContain(areaPerm("gifts", "view"));
    expect(set?.privileges).not.toContain(areaPerm("setup", "view"));
    expect(levelOf(permsFor("organisation", "manager", { roles: { organisation: { manager: [P.mapFrameworks] } } }), "setup")).toBe("delete");
  });
  it("lets one person be given Edit of an area by exception, which brings View with it", () => {
    const perms = permsForPerson("organisation", "viewer", { grant: [areaPerm("proposals", "edit")] });
    expect(levelOf(perms, "proposals")).toBe("edit");
    expect(perms).toContain(areaPerm("proposals", "view"));
  });
});

describe("what an area's level does", () => {
  it("shows the menu only the pages of the areas a person may view", () => {
    const only = [P.access, P.viewWorkOrders, areaPerm("proposals", "view"), areaPerm("gifts", "view")];
    expect(pages(only)).toContain("proposals");
    expect(pages(only)).toContain("work-orders");
    expect(pages(only)).not.toContain("beneficiaries");
    expect(pages(only)).not.toContain("assignment");
    expect(pages(only)).not.toContain("rules");
    expect(pages([P.access, P.viewWorkOrders, P.mapFrameworks, areaPerm("setup", "view")])).toContain("rules"); // Setup view is enough to read the rules
  });
  it("names the area of every kind of change", () => {
    expect(areaOfAction("asg-assign")).toBe("assignment");
    expect(areaOfAction("cnf-confirm")).toBe("assignment");
    expect(areaOfAction("prg-phase")).toBe("progress");
    expect(areaOfAction("ben-erase")).toBe("beneficiaries");
    expect(areaOfAction("enr-add")).toBe("beneficiaries");
    expect(areaOfAction("prp-add")).toBe("proposals");
    expect(areaOfAction("gift-benefit")).toBe("gifts");
    expect(areaOfAction("tpl-save")).toBe("communications"); // what donors are told is its own area (DECISIONS 453)
    expect(areaOfAction("obx-build")).toBe("communications");
    expect(areaOfAction("profile-set")).toBe("setup");
    expect(areaOfAction("sample-load")).toBe("setup");
    expect(areaOfAction("agr-add")).toBe("partners");
    expect(areaOfAction("something-new")).toBe("partners"); // the projects handler answers it
    expect(areaOfAction(undefined)).toBe("partners");
  });
  it("leaves the register and the proposals out of what a person with no view of them is sent", () => {
    const body = { beneficiaries: { records: [{ id: "PRS-0001" }], counters: { person: 1 } }, enrolments: { records: [{ id: "E1" }], counter: 1 }, proposals: { funders: [{ id: "F1" }], records: [{ id: "P1" }], counter: 1 }, outcomes: [{ id: "o1" }] };
    const out = withoutHiddenAreas(body, [P.access, P.viewWorkOrders, areaPerm("gifts", "view")]);
    expect(out.beneficiaries).toEqual({ records: [], counters: { person: 1 } });
    expect(out.enrolments.records).toEqual([]);
    expect(out.proposals).toEqual({ funders: [], records: [], counter: 1 });
    expect(out.outcomes).toEqual([{ id: "o1" }]);
    expect(withoutHiddenAreas(body, [P.access, P.viewWorkOrders])).toEqual(body); // an older sign-in sees everything, as before
  });
});

describe("the Delete level (decision 435)", () => {
  it("includes Edit and View, and Edit alone does not delete", () => {
    const perms = [P.access, areaPerm("beneficiaries", "delete"), areaPerm("gifts", "edit")];
    expect(levelOf(perms, "beneficiaries")).toBe("delete");
    expect(canArea(perms, "beneficiaries", "edit")).toBe(true);
    expect(canArea(perms, "gifts", "edit")).toBe(true);
    expect(canArea(perms, "gifts", "delete")).toBe(false);
  });
  it("sets a role to Edit without Delete, and to Delete, which brings the lower steps", () => {
    const edit = level(undefined, "gifts", "beneficiaries", "edit"); // the Gifts officer could delete; now it edits only
    const perms = permsFor("organisation", "gifts", edit);
    expect(levelOf(perms, "beneficiaries")).toBe("edit");
    expect(levelOf(perms, "gifts")).toBe("delete");
    const up = level(undefined, "agent", "proposals", "delete");
    expect(roleSetsOf("organisation", up).find((r) => r.id === "agent")?.privileges).toEqual(expect.arrayContaining([areaPerm("proposals", "view"), areaPerm("proposals", "edit"), areaPerm("proposals", "delete")]));
  });
  it("knows a change that takes a record away by a word in its name", () => {
    for (const a of ["remove", "remove-many", "ben-erase", "ben-remove", "tpl-remove", "prp-line-remove", "sample-remove", "sample-scenario-remove", "clear-legacy", "cluster-remove"]) expect(isDeleteAction(a)).toBe(true);
    for (const a of ["ben-add", "asg-assign", "prg-phase", "gift-benefit", "removed-note", "auto-sweep", undefined]) expect(isDeleteAction(a)).toBe(false);
  });
});

describe("Donor communications, once part of Setup (DECISIONS 453)", () => {
  const setup = (step: "view" | "edit" | "delete") => areaPerm("setup", step), comms = (step: "view" | "edit" | "delete") => areaPerm("communications", step);
  it("gives a set saved with seven areas the same level in Donor communications as it had in Setup", () => {
    expect(fromSeven([areaPerm("gifts", "view"), setup("view"), setup("edit")])).toEqual([areaPerm("gifts", "view"), setup("view"), setup("edit"), comms("view"), comms("edit")]);
    expect(fromSeven([areaPerm("gifts", "edit")])).toEqual([areaPerm("gifts", "edit")]);
    expect([isOlderSet(undefined), isOlderSet(7), isOlderSet(8)]).toEqual([true, true, false]);
  });
  it("keeps an older role's reach, and lets a role saved since hold Setup without Donor communications", () => {
    const older = { roles: { organisation: { agent: [setup("view")] } } };
    expect(roleSetsOf("organisation", older).find((r) => r.id === "agent")?.privileges).toEqual([comms("view"), setup("view")]);
    const since = { ...older, areas: 8 };
    expect(roleSetsOf("organisation", since).find((r) => r.id === "agent")?.privileges).toEqual([setup("view")]);
  });
  it("brings an older layer up to date at its next change, so nothing is lost when one level is then changed", () => {
    const older = { roles: { organisation: { agent: [setup("view"), setup("edit")] } } };
    const r = applyPrivilegeAction(older, { type: "organisation", role: "agent", op: "level", subject: "gifts", level: "view" });
    if ("error" in r) throw new Error(r.error);
    expect(r.value.areas).toBe(9); // the mark of today's sets (DECISIONS 457)
    expect(r.value.roles?.organisation?.["agent"]).toEqual([areaPerm("gifts", "view"), comms("view"), comms("edit"), setup("view"), setup("edit")]);
  });
  it("reads a person's older exception for Setup as one for Donor communications too, and a newer one on its own", () => {
    const on = (ex: object) => permsForPerson("organisation", "viewer", ex).includes(comms("view"));
    expect([on({ grant: [setup("view")] }), on({ grant: [setup("view")], exAreas: 8 })]).toEqual([true, false]);
  });
  it("lets an older sign-in with the broad edit permission into both, and one with only the broad view into neither", () => {
    expect([canArea([P.access, P.mapFrameworks], "communications", "edit"), canArea([P.access, P.viewWorkOrders], "communications", "view"), canArea([P.access, P.viewWorkOrders], "setup", "view")]).toEqual([true, false, false]);
  });
});

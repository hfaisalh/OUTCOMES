/**
 * menu.test.ts
 *
 * What it does: tests menu.ts. The menu follows the CRM role's permissions.
 */

import { describe, expect, it } from "vitest";
import { isPageId, landingPage, PAGE_IDS, menuEntries, PERMISSIONS as P, visibleMenu } from "./menu";

describe("visibleMenu", () => {
  it("shows nothing without the access permission, even with others", () => {
    expect(visibleMenu([P.viewWorkOrders, P.settings])).toEqual([]);
    expect(landingPage([P.viewWorkOrders])).toBeNull();
  });

  it("shows only the items the role allows", () => {
    const ids = visibleMenu([P.access, P.viewWorkOrders, P.dashboards]).map((m) => m.id);
    expect(ids).toEqual(["home", "work-orders", "proposals", "projects", "partners", "beneficiaries", "outcome-records", "assignment", "confirmation", "allocate", "progress", "outcome-list", "dashboard", "audit", "attention"]);
  });

  it("lands on the first allowed item", () => {
    expect(landingPage([P.access, P.settings, P.mapFrameworks], (id) => id !== "outbox")).toBe("data-feed"); // with the Communications outbox off, as it is until an organisation switches it on
  });

  it("shows everything to a role with every permission", () => {
    expect(visibleMenu(Object.values(P))).toHaveLength(33); // 25, the seven Governance pages (decisions 515, 517, 519) and the Document store in Data (decision 523)
  });

  it("keeps the registers and the journey in the side menu (Gifts, Projects, Partners, Beneficiaries, Outcomes, Allocation) and puts setup behind one Settings entry", () => {
    const all = menuEntries(Object.values(P));
    expect(all.filter((e) => e.section === "Work").map((e) => e.id)).toEqual(["home", "work-orders", "proposals", "projects", "partners", "beneficiaries", "outcome-records", "allocation", "dashboard", "governance"]);
    expect(all.find((e) => e.id === "allocation")?.pages.map((p) => p.id)).toEqual(["assignment", "confirmation", "allocate", "progress", "outcome-list"]);
    // Getting data in has its own area (DECISIONS 92), and setup is behind the gear.
    expect(all.filter((e) => e.section === "Data").map((e) => e.id)).toEqual(["data"]);
    expect(all.find((e) => e.id === "data")?.pages.map((p) => p.id)).toEqual(["data-feed", "data-store", "data-files", "audit", "sources"]);
    const setup = all.filter((e) => e.section === "Set up");
    expect(setup.map((e) => e.id)).toEqual(["setup"]);
    expect(setup[0]?.pages.map((p) => p.id)).toEqual(["attention", "workflows", "rules", "benefits", "templates", "communications", "users", "settings"]);
  });

  it("shows the Templates tab only when the feature is on, and only to a person who may map frameworks (DECISIONS 350)", () => {
    const tabs = (perms: string[], on: boolean) => menuEntries(perms, (id) => on || id !== "templates").find((e) => e.id === "setup")?.pages.map((p) => p.id) ?? [];
    expect(tabs(Object.values(P), true)).toContain("templates");
    expect(tabs(Object.values(P), false)).not.toContain("templates");
    expect(tabs([P.access, P.viewWorkOrders, P.settings], true)).not.toContain("templates");
  });

  it("shows the Communications tab in Settings only when the feature is on, and only to a person who may map frameworks (DECISIONS 352, 353)", () => {
    const has = (perms: string[], on: boolean) => (menuEntries(perms, (id) => on || id !== "outbox").find((e) => e.id === "setup")?.pages.map((p) => p.id) ?? []).includes("communications");
    expect(has(Object.values(P), true)).toBe(true);
    expect(has(Object.values(P), false)).toBe(false);
    expect(has([P.access, P.viewWorkOrders, P.settings], true)).toBe(false);
  });

  it("shows only the Settings tabs a role may use, and no Settings at all without any of them", () => {
    expect(menuEntries([P.access, P.viewWorkOrders]).find((e) => e.id === "setup")?.pages.map((p) => p.id)).toEqual(["attention"]);
    expect(menuEntries([P.access, P.viewWorkOrders]).find((e) => e.id === "data")?.pages.map((p) => p.id)).toEqual(["audit"]);
    expect(menuEntries([P.access, P.mapFrameworks], (id) => id !== "outbox").map((e) => e.id)).toEqual(["setup", "governance"]); // an older, broad sign-in sees Governance as it sees Setup (decision 515)
    expect(menuEntries([P.access, P.dashboards]).map((e) => e.id)).toEqual(["dashboard"]);
  });
});

describe("pages kept across a reload", () => {
  it("accepts only known page ids from the address", () => {
    expect(isPageId("workflows")).toBe(true);
    expect(isPageId("work-orders")).toBe(true);
    expect(isPageId("nope")).toBe(false);
    expect(isPageId("")).toBe(false);
    expect(PAGE_IDS.length).toBe(new Set(PAGE_IDS).size);
  });
});

describe("feature switches in the menu (decision 332)", () => {
  it("leaves out a page whose feature is off, and lands on the next page", () => {
    const off = (id: string) => id !== "home";
    expect(visibleMenu(Object.values(P), off).some((m) => m.id === "home")).toBe(false);
    expect(landingPage(Object.values(P), off)).toBe("work-orders");
    expect(landingPage(Object.values(P))).toBe("home"); // with every feature on, Home is first
  });
});

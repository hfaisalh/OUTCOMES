/**
 * find.test.ts
 *
 * What it does: tests the rule of the quick find (DECISIONS 539) on an invented menu.
 * Who calls it: vitest. Depends on: app/quick-find/find.ts.
 */
import { describe, expect, it } from "vitest";
import type { MenuEntry, MenuItem } from "../menu";
import { findPlaces, placesOf } from "./find";

const item = (id: string, label: string, section: MenuItem["section"] = "Work"): MenuItem => ({ id, label, icon: "", permission: "x", section }) as MenuItem;
const entries: MenuEntry[] = [
  { id: "home", label: "Home", icon: "", section: "Work", pages: [item("home", "Home")] },
  { id: "gifts", label: "Gifts", icon: "", section: "Work", pages: [item("work-orders", "Gifts"), item("attention", "Needs attention")] },
  { id: "projects", label: "Projects", icon: "", section: "Work", pages: [item("projects", "Projects")] },
  { id: "beneficiaries", label: "Beneficiaries", icon: "", section: "Work", pages: [item("beneficiaries", "Beneficiaries")] },
  { id: "setup", label: "Settings", icon: "", section: "Set up", pages: [item("users", "Users", "Set up"), item("workflows", "Workflows", "Set up")] },
];
const places = placesOf(entries);
const ids = (typed: string) => findPlaces(typed, places).map((p) => p.id);

describe("the places of the quick find", () => {
  it("are the pages of the menu, each with the entry it sits under", () => {
    expect(places.map((p) => p.id)).toEqual(["home", "work-orders", "attention", "projects", "beneficiaries", "users", "workflows"]);
    expect(places.find((p) => p.id === "attention")?.group).toBe("Gifts");
    expect(places.find((p) => p.id === "home")?.group).toBe(""); // a page that is its own entry has no group to show
    expect(places.find((p) => p.id === "users")?.section).toBe("Set up");
  });
  it("are only what the menu was given: a page left out of the menu cannot be found", () => {
    expect(findPlaces("dashboard", places)).toEqual([]);
  });
});

describe("finding a place", () => {
  it("lists every place, in the order of the menu, when nothing is typed", () => {
    expect(ids("")).toEqual(places.map((p) => p.id));
    expect(ids("   ")).toEqual(places.map((p) => p.id));
  });
  it("puts a name that starts with the letters first", () => {
    expect(ids("pro")[0]).toBe("projects");
    expect(ids("us")[0]).toBe("users");
  });
  it("finds a word inside a name, and takes no notice of capitals", () => {
    expect(ids("ATTENTION")).toEqual(["attention"]);
  });
  it("finds a page by the entry it sits under, after the pages named for it", () => {
    expect(ids("gifts")).toEqual(["work-orders", "attention"]);
    expect(ids("settings")).toEqual(["users", "workflows"]);
  });
  it("finds a page by another word people use for it", () => {
    expect(ids("orphans")).toEqual(["beneficiaries"]);
    expect(ids("donations")).toEqual(["work-orders"]);
  });
  it("needs every typed word to fit", () => {
    expect(ids("needs gifts")).toEqual(["attention"]);
    expect(ids("needs projects")).toEqual([]);
  });
  it("returns nothing for letters that fit no place", () => {
    expect(ids("zzz")).toEqual([]);
  });
  it("shows no more than the number asked for when something is typed", () => {
    expect(findPlaces("s", places, 2)).toHaveLength(2);
  });
});

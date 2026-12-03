/**
 * look-alike.test.ts
 *
 * What it does: examples of the look-alike rule (DECISIONS 461), with invented names only.
 * Who calls it: vitest. Depends on: look-alike.ts.
 */

import { describe, expect, it } from "vitest";
import { alike, isPossibleMatch, lookAlikes, ORG_WORDS, possibleMatch, words } from "./look-alike";

const saved = [
  { id: "p1", name: "Sample Relief Foundation" },
  { id: "p2", name: "Example Homes Lahore" },
  { id: "p3", name: "Partner A" },
];

describe("the words of a name", () => {
  it("ignores capitals, accents, punctuation and small joining words", () => {
    expect(words("The  Sample-Relief & Aid of Café")).toEqual(["sample", "relief", "aid", "cafe"]);
  });
  it("keeps every word when only small words are there", () => {
    expect(words("The And")).toEqual(["the", "and"]);
  });
  it("leaves out the words most organisations carry, when asked", () => {
    expect(words("Sample Relief Foundation Ltd", ORG_WORDS)).toEqual(["sample", "relief"]);
  });
});

describe("two names look alike", () => {
  it("when they are the same once spaces are out", () => {
    expect(alike("Al Khidmat", "Alkhidmat")).toBe(true);
  });
  it("when every word of one is in the other", () => {
    expect(alike("Winter Kit", "Winter Kit with Blanket")).toBe(true);
    expect(alike("Example Homes Lahore", "Example Orphan Care Homes Lahore")).toBe(true);
  });
  it("when one starts with the whole of the other", () => {
    expect(alike("Alkhidmat", "Alkhidmatfoundation")).toBe(true);
  });
  it("when one word differs by a slip of a letter", () => {
    expect(alike("Sample Khidmat", "Sample Khidmet")).toBe(true);
  });
  it("when only the organisation word differs, for partners and funders", () => {
    expect(alike("Sample Relief Foundation", "Sample Relief Trust", ORG_WORDS)).toBe(true);
    expect(alike("Sample Relief Foundation", "Sample Relief Trust")).toBe(false);
  });
});

describe("two names stay apart", () => {
  it("when they are short labels of the same kind", () => {
    expect(alike("Partner A", "Partner B")).toBe(false);
    expect(alike("Home 1", "Home 2")).toBe(false);
    expect(alike("Cluster 10", "Cluster 11")).toBe(false);
    expect(alike("Sample Home", "Sample Home 2")).toBe(false);
    expect(alike("Group", "Group B")).toBe(false);
  });
  it("when they share a word but name different places", () => {
    expect(alike("Example Homes Lahore", "Example Homes Karachi")).toBe(false);
  });
  it("when they are simply different", () => {
    expect(alike("Water Pump", "Ration Pack")).toBe(false);
  });
});

describe("the question a save rule asks", () => {
  it("names the look-alike and starts with the words a screen looks for", () => {
    const q = possibleMatch("partner", "Sample Relief Trust", saved, "", ORG_WORDS);
    expect(q).toBe('Possible match: "Sample Relief Foundation". If this is a different partner, choose Save as new.');
    expect(isPossibleMatch(q)).toBe(true);
  });
  it("asks nothing for a name that looks like nothing saved", () => {
    expect(possibleMatch("partner", "Northern Wells", saved)).toBe("");
  });
  it("asks nothing for an exact copy, which the save rule refuses in its own words", () => {
    expect(possibleMatch("partner", "sample relief foundation", saved)).toBe("");
  });
  it("asks nothing when a record is saved again under its own name", () => {
    expect(lookAlikes("Example Homes Lahore", [...saved, { id: "p4", name: "Example Homes" }], "p2")).toEqual([]);
  });
  it("asks when a record is renamed to look like another", () => {
    expect(lookAlikes("Example Homes", saved, "p3").map((r) => r.id)).toEqual(["p2"]);
  });
  it("names at most three and counts the rest", () => {
    const many = ["One", "Two", "Three", "Four"].map((n, i) => ({ id: `x${i}`, name: `Sample Wells ${n}` }));
    expect(possibleMatch("project", "Sample Wells", many)).toContain("and 1 more");
  });
});

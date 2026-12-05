/**
 * distributions.test.ts
 *
 * What it does: shows by example how a distribution is recorded and added up (DECISIONS 532), with invented places.
 * Who calls it: `npx vitest run modules/40-distributions`. Depends on: distributions.ts.
 */

import { describe, expect, it } from "vitest";
import { applyDistributionAction, emptyDistributions, eventsOf, inPeriod, reachedWords, totalsOf, type Distributions } from "./distributions.js";

const P = new Set(["winter"]);
const at = "2027-02-20T09:00:00.000Z";
const ask = (d: Distributions, b: Record<string, unknown>) => applyDistributionAction(d, { action: "dst-add", projectId: "winter", ...b }, "Sample Officer", at, P);
const add = (d: Distributions, b: Record<string, unknown>): Distributions => { const r = ask(d, b); if (!r || "error" in r) throw new Error(r ? r.error : "not understood"); return r.value; };
const sample = (): Distributions => add(add(add(emptyDistributions(), { date: "2027-01-10", place: "Sample Town", lead: "Sample Lead", reached: 120, reachedKind: "households", counts: [{ what: "Winter packs", number: 120 }, { what: "Blankets", number: 240 }] }),
  { date: "2027-01-12", place: "sample town", reached: 80, reachedKind: "households", counts: [{ what: "winter  packs", number: 80 }] }), { date: "2027-02-02", place: "Sample Village", reached: 300, counts: [{ what: "Meals", number: 300 }], link: "https://drive.example.org/f/9" });

describe("recording a distribution", () => {
  it("keeps one event for one place and one day, numbered and stamped", () => {
    const d = sample();
    expect(d.events[0]).toMatchObject({ id: "D-00001", place: "Sample Town", lead: "Sample Lead", reached: 120, reachedKind: "households", by: "Sample Officer" });
    expect(d.events[2]).toMatchObject({ reachedKind: "people", link: "https://drive.example.org/f/9" });
    expect(eventsOf(d, "winter").map((e) => e.id)).toEqual(["D-00003", "D-00002", "D-00001"]);
  });
  it("needs a real project, a place, a day that has come, and something counted", () => {
    const d = emptyDistributions();
    expect(ask(d, { projectId: "nowhere", place: "X", reached: 1 })).toEqual({ error: "That project was not found." });
    expect(ask(d, { place: "", reached: 1 })).toEqual({ error: "Say where it was." });
    expect(ask(d, { place: "X", reached: 1, date: "2027-02-21" })).toEqual({ error: "A distribution cannot be dated in the future." });
    expect(ask(d, { place: "X" })).toEqual({ error: "Count at least one thing: how many were reached, or how many of something were given." });
    expect(ask(d, { place: "X", reached: 1.5 })).toEqual({ error: "Give how many were reached as a whole number." });
  });
  it("refuses a half-filled line, the same thing twice, and a link that is not https", () => {
    const d = emptyDistributions();
    expect(ask(d, { place: "X", counts: [{ what: "", number: 5 }] })).toEqual({ error: "Say what was counted beside each number." });
    expect(ask(d, { place: "X", counts: [{ what: "Packs", number: 0 }] })).toEqual({ error: "Give how many Packs as a whole number, 1 or more." });
    expect(ask(d, { place: "X", counts: [{ what: "Packs", number: 5 }, { what: "packs", number: 2 }] })).toEqual({ error: "packs is counted twice. Put it on one line." });
    expect(ask(d, { place: "X", reached: 3, link: "http://example.org" })).toEqual({ error: "A link starts with https:// and has no spaces." });
    expect(add(d, { place: "X", reached: 3, counts: [{ what: "", number: "" }] }).events[0]!.counts).toEqual([]); // an empty line is skipped
  });
  it("removes an event, and leaves the number unused", () => {
    const r = applyDistributionAction(sample(), { action: "dst-remove", id: "D-00002" }, "Sample Manager", at, P);
    if (!r || "error" in r) throw new Error("expected removal");
    expect(r.value.events.map((e) => e.id)).toEqual(["D-00001", "D-00003"]);
    expect(r.value.counter).toBe(3);
  });
});

describe("adding distributions up", () => {
  it("adds by item and by place, treating other capitals and spaces as the same thing", () => {
    const t = totalsOf(sample().events);
    expect(t).toMatchObject({ events: 3, places: 2, people: 300, households: 200 });
    expect(t.byItem).toEqual([{ what: "Meals", number: 300 }, { what: "Blankets", number: 240 }, { what: "Winter packs", number: 200 }]);
    expect(t.byPlace[0]).toEqual({ place: "Sample Town", events: 2, people: 0, households: 200 });
    expect(reachedWords(t)).toBe("300 people and 200 households");
    expect(reachedWords({ people: 1, households: 0 })).toBe("1 person");
  });
  it("adds up one period, both days included", () => {
    const jan = inPeriod(sample().events, "2027-01-01", "2027-01-31");
    expect(jan).toHaveLength(2);
    expect(totalsOf(jan).byItem).toEqual([{ what: "Blankets", number: 240 }, { what: "Winter packs", number: 200 }]);
    expect(inPeriod(sample().events, "2027-01-12", "")).toHaveLength(2);
  });
});

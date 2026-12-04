/**
 * person-prefs.test.ts
 *
 * What it does: checks what is remembered for a person: read safely, kept apart for each person and organisation, and put back into the list tools.
 * Who calls it: npm test. Depends on: person-prefs.ts. Invented people only.
 */

import { describe, expect, it } from "vitest";
import { densityOf, prefsKey, readPrefs, setDensity, setWidth, syncPrefs, widthsOf } from "./person-prefs";

describe("what a person's lists remember", () => {
  it("keeps each person in each organisation apart", () => {
    expect(prefsKey({ org: "a", email: "Sample@Example.org" })).toBe("outcomes.prefs.a.sample@example.org");
    expect(prefsKey({ org: "b", email: "sample@example.org" })).not.toBe(prefsKey({ org: "a", email: "sample@example.org" }));
    expect(prefsKey(null)).toBe("outcomes.prefs.demo.demo");
  });
  it("reads what was kept, and gives the usual settings for anything else", () => {
    expect(readPrefs('{"density":"compact","hidden":{"partners:0":[2]},"sort":{},"widths":{"partners:0":{"1":180}}}')).toEqual({ density: "compact", hidden: { "partners:0": [2] }, sort: {}, widths: { "partners:0": { "1": 180 } } });
    expect(readPrefs("not json")).toEqual({ density: "comfortable", hidden: {}, sort: {}, widths: {} });
    expect(readPrefs('{"density":"huge","hidden":[1]}').density).toBe("comfortable");
    expect(readPrefs(null).hidden).toEqual({});
  });
  it("follows the list tools after the first draw, and holds widths and the row height", () => {
    const tools = { sort: {}, hidden: {} as Record<string, number[]> };
    syncPrefs({ org: "t", email: "one@example.org" }, tools); // first draw: loads (nothing kept in a test)
    tools.hidden = { "partners:0": [3] };
    syncPrefs({ org: "t", email: "one@example.org" }, tools);
    setWidth("partners:0", 1, 201.6);
    expect(widthsOf("partners:0")).toEqual({ "1": 202 });
    setWidth("partners:0", 1, null);
    expect(widthsOf("partners:0")).toEqual({});
    setDensity("compact");
    expect(densityOf()).toBe("compact");
    // Another person starts from the usual settings, not from the first person's.
    const other = { sort: {}, hidden: { stale: [1] } as Record<string, number[]> };
    syncPrefs({ org: "t", email: "two@example.org" }, other);
    expect(other.hidden).toEqual({});
    expect(densityOf()).toBe("comfortable");
  });
});

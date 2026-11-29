/**
 * flush-plan.test.ts
 *
 * What it does: tests the rules of a flush (DECISIONS 361) on an invented setup: what is kept, what is cleared, that the outbox keeps its senders, that an unknown setting stops it, and that every setting the app knows has been sorted into kept or cleared.
 * Who calls it: vitest. Depends on: scripts/lib/flush-plan.mjs (kept here because the tests only run from modules/ and app/) and the setup type in modules/00-platform/store.ts (read as text).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script module with no types
import { CLEAR_KEYS, KEEP_KEYS, flushedConfig, stable } from "../../scripts/lib/flush-plan.mjs";

describe("flushing a saved setup", () => {
  const config = { frameworks: [{ id: "wf" }], logins: [{ email: "a" }], crm: { kind: "files" }, outcomes: [{ id: 1 }, { id: 2 }], idCounters: { OUT: 69 }, giftProjects: [{ id: "g" }], outbox: { records: [{ id: "m" }], settings: { baseUrl: "https://x.example.org" }, senders: [{ id: "s" }], rules: [{ id: "r" }] }, donorEmails: { D1: "a@example.org" }, version: 5 };
  it("keeps the setup and the logins, clears the records, counters and donor emails, and keeps the outbox's senders", () => {
    const r = flushedConfig(config);
    expect(r.config).toMatchObject({ frameworks: [{ id: "wf" }], logins: [{ email: "a" }], crm: { kind: "files" }, version: 5, outbox: { records: [], settings: { baseUrl: "https://x.example.org" }, senders: [{ id: "s" }], rules: [{ id: "r" }] } });
    for (const gone of ["outcomes", "idCounters", "giftProjects", "donorEmails"]) expect(r.config).not.toHaveProperty(gone);
    expect(r.cleared).toContainEqual({ key: "outcomes", count: 2 });
    expect(r.unknown).toEqual([]);
  });
  it("stops on a setting it does not know", () => {
    expect(flushedConfig({ ...config, brandNewSetting: 1 }).unknown).toEqual(["brandNewSetting"]);
  });
  it("compares two setups whatever order their keys are in", () => {
    expect(stable({ a: 1, b: { c: 2, d: 3 } })).toBe(stable({ b: { d: 3, c: 2 }, a: 1 }));
  });
  it("has sorted every setting the app knows into kept or cleared, so a new one cannot be forgotten", () => {
    const text = readFileSync("modules/00-platform/store.ts", "utf8");
    const body = text.slice(text.indexOf("export interface OrgConfig"), text.indexOf("// What the last pick-up did"));
    const keys = [...body.matchAll(/^\s{2}([a-zA-Z]+)\??:/gm)].map((m) => m[1] as string);
    expect(keys.length).toBeGreaterThan(30);
    const sorted = new Set([...KEEP_KEYS, ...CLEAR_KEYS, "outbox"]);
    expect(keys.filter((k) => !sorted.has(k))).toEqual([]);
  });
});

/**
 * rules.test.ts
 *
 * What it does: tests that the list of automation rules (DECISIONS 283) carries the numbers in use now, and that every rule names the decision it comes from, so the list stays a faithful description.
 * Who calls it: vitest. Depends on: rules.ts.
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { automationRules, DEFAULT_GRACE_DAYS } from "./rules";

const all = (s = { graceDays: 15, requireRef: false }) => automationRules(s);

describe("the automation rules", () => {
  it("lists the sections in the order a gift travels", () => {
    expect(all().map((x) => x.id)).toEqual(["register", "reading", "assign", "confirm", "allocate", "waiting", "release", "agreements", "lifecycle", "delivery", "reporting", "timing", "access", "costs", "automatic"]);
  });
  it("gives every rule its words and the decision it comes from", () => {
    for (const s of all()) for (const r of s.rules) { expect(r.text.length).toBeGreaterThan(20); expect(r.decision).toMatch(/^DECISIONS \d+/); }
  });
  it("carries the numbers in use now: grace days, the default batch size and confirm days, and a partner's own batch size", () => {
    const rules = (s: Parameters<typeof all>[0], id: string) => all(s).find((x) => x.id === id)!.rules.map((r) => r.text).join(" ");
    expect(rules({ graceDays: 15, requireRef: false }, "release")).toContain("15 days");
    expect(rules({ graceDays: 30, requireRef: false }, "release")).toContain("30 days");
    expect(rules({ graceDays: 15, requireRef: false }, "assign")).toContain("batches of 10");
    expect(rules({ graceDays: 15, requireRef: false, batchSize: 25 } as never, "assign")).toContain("batches of 25");
    expect(rules({ graceDays: 15, requireRef: false }, "confirm")).toContain("3 days");
    expect(DEFAULT_GRACE_DAYS).toBe(15);
  });
  it("carries the payment reading numbers as the organisation set them", () => {
    const text = (payRules?: object) => all({ graceDays: 15, requireRef: false, payRules } as never).find((x) => x.id === "reading")!.rules.map((r) => r.text).join(" ");
    expect(text()).toContain("within 45 days of the newest payment");
    expect(text({ activeDays: 60, holdDays: 10, joinParts: false })).toContain("within 60 days of the newest payment");
    expect(text({ holdDays: 10, joinParts: false })).toContain("until 10 days after");
    expect(text({ joinParts: false })).toContain("This is switched off.");
  });
  it("says whether an ID is needed, as the setting is now", () => {
    const text = (on: boolean) => all({ graceDays: 15, requireRef: on }).find((x) => x.id === "allocate")!.rules.map((r) => r.text).join(" ");
    expect(text(true)).toContain("This is switched on.");
    expect(text(false)).toContain("A setting can require an ID.");
  });
  it("states the allocation order in use, as the organisation set it", async () => {
    const { reorder, DEFAULT_STEPS, setStepOn } = await import("../09-allocation/order");
    const place = (steps?: Parameters<typeof automationRules>[0]["steps"]) => automationRules({ graceDays: 15, requireRef: false, ...(steps ? { steps } : {}) }).find((x) => x.id === "allocate")!.rules.find((r) => r.text.startsWith("Which place"))!.text;
    const usual = place();
    expect(usual.indexOf("own beneficiaries")).toBeLessThan(usual.indexOf("marked priority"));
    expect(usual.indexOf("marked priority")).toBeLessThan(usual.indexOf("least funded"));
    const changed = place(reorder(setStepOn(DEFAULT_STEPS, "own", false), "fill", 0));
    expect(changed).not.toContain("own beneficiaries"); // off: not in the order
    expect(changed.indexOf("least funded")).toBeLessThan(changed.indexOf("marked priority"));
    expect(changed.startsWith("Which place, in this order: the previous beneficiary")).toBe(true); // the fixed first step stays first
    expect(changed).toContain("then the earliest enrolled");
  });
});

// --- Every rule shown is real (DECISIONS 345) ---
// A rule that names a decision that is not in the record, or code that is not there, is a claim nobody can check. These two tests stop that.
describe("every rule shown can be traced", () => {
  const decisions = readFileSync("docs/DECISIONS.md", "utf8");
  const known = new Set<number>();
  for (const m of decisions.matchAll(/^(?:#+\s*)?(\d{1,3})[.\s(:]/gm)) known.add(Number(m[1]));
  for (const m of decisions.matchAll(/^\s*(\d{1,3})\. \*\*/gm)) known.add(Number(m[1]));
  const sections = automationRules({ graceDays: 15, requireRef: false });

  it("names only decisions that are in docs/DECISIONS.md, and every rule names one", () => {
    for (const sec of sections) for (const r of sec.rules) {
      const nums = (r.decision.match(/\d+/g) ?? []).map(Number);
      expect(nums.length, `${sec.id}: "${r.text.slice(0, 40)}" names no decision`).toBeGreaterThan(0);
      for (const n of nums) expect(known.has(n), `${sec.id}: DECISIONS ${n} is not in the record`).toBe(true);
    }
  });
  it("points at code that exists, and no section is empty", () => {
    for (const sec of sections) {
      expect(sec.rules.length, `${sec.id} has no rules`).toBeGreaterThan(0);
      expect(sec.code.length, `${sec.id} names no code`).toBeGreaterThan(0);
      for (const c of sec.code) expect(existsSync(c), `${sec.id}: ${c} does not exist`).toBe(true);
    }
  });
  it("has no two sections with the same title or id", () => {
    expect(new Set(sections.map((x) => x.id)).size).toBe(sections.length);
    expect(new Set(sections.map((x) => x.title)).size).toBe(sections.length);
  });
});

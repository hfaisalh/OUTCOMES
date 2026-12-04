/**
 * ask.test.ts
 *
 * What it does: checks the in-page "are you sure" window: the yes button names the action, the question is escaped, and with no page the answer is no.
 * Who calls it: npm test. Depends on: ask.ts.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { askHtml, askSure, removeQuestion } from "./ask";

describe("the in-page question", () => {
  it("names the action on the yes button and offers Cancel", () => {
    const html = askHtml("Remove Sample Partner?", "Remove the partner");
    expect(html).toContain(">Remove the partner<");
    expect(html).toContain(">Cancel<");
    expect(html).toContain('class="danger"');
  });
  it("escapes the question", () => {
    expect(askHtml("Remove <b>x</b>?", "Remove")).toContain("&lt;b&gt;");
  });
  it("answers no where there is no page to ask on", async () => {
    expect(await askSure("Remove?", "Remove")).toBe(false);
  });
});

// Rule (DECISIONS 480): no screen uses the browser's own confirm box. This reads every file of the app and fails on one that does.
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : []; });
describe("no browser confirm box anywhere in the app", () => {
  it("finds none", () => {
    const found = files("app").filter((p) => /window\.confirm\(|[^.\w]confirm\(/.test(readFileSync(p, "utf8")));
    expect(found).toEqual([]);
  });
});

describe("the one question for every removal (DECISIONS 507)", () => {
  it("says what is removed, what goes with it, and that it cannot be undone", () => {
    expect(removeQuestion("this payment term")).toBe("Remove this payment term? This cannot be undone.");
    expect(removeQuestion("this outcome type", "Its fields go with it.")).toBe("Remove this outcome type? Its fields go with it. This cannot be undone.");
  });
  it("is used by every screen file that sends a remove, delete or erase request", () => {
    // Rule: nothing is removed on a single click. A file that sends such a request must take the question from this file.
    // Left out: tests, the demo's stand-in server, and the list of server calls (api.ts), whose callers ask.
    // Also left out: Salesforce gifts and Templates, which ask in the page itself with their own two buttons (a count and a preview go with the question).
    const files: string[] = [];
    const walk = (dir: string): void => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".ts") && !p.endsWith(".test.ts")) files.push(p); } };
    walk(join(process.cwd(), "app"));
    const missing = files.filter((f) => !/demo-change\.ts$|salesforce-events\.ts$|templates-events\.ts$|shared[\\/]api\.ts$|shared[\\/]ask\.ts$/.test(f)).filter((f) => { const text = readFileSync(f, "utf8"); return /action: "[a-z-]*(remove|delete|erase)[a-z-]*"/.test(text) && !/from "[./]+(shared\/)?ask"/.test(text); });
    expect(missing.map((f) => f.replace(process.cwd(), ""))).toEqual([]);
  });
});


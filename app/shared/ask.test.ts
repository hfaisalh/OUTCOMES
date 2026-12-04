/**
 * ask.test.ts
 *
 * What it does: checks the in-page "are you sure" window: the yes button names the action, the question is escaped, and with no page the answer is no.
 * Who calls it: npm test. Depends on: ask.ts.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { askHtml, askSure } from "./ask";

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

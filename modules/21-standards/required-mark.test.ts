/**
 * required-mark.test.ts
 *
 * What it does: keeps the rule of the red star true on every screen (DECISIONS 538): a control drawn as `required` has the shared star on its label, and no screen draws a mark of its own.
 * Who calls it: vitest. Depends on: the screen files under app/ (read as text) and app/shared/required-mark.ts.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REQ, reqMark } from "../../app/shared/required-mark";

// --- Every screen file, as lines ---
const filesIn = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? filesIn(p) : /\.ts$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : []; });
const lines = filesIn("app").flatMap((file) => readFileSync(file, "utf8").split("\n").map((text, n) => ({ where: `${file}:${n + 1}`, file, text })));

// Rule: the sign-in page has no stars (both fields are always needed), and a label kept only for a screen reader shows nothing.
const exempt = (l: { file: string; text: string }): boolean => l.file.endsWith("signin-page.ts") || /<label class="sr-only"[^>]*>[^<]*<\/label><input[^>]*\srequired\b/.test(l.text);

describe("the red star of a field that must be filled", () => {
  it("is one mark, hidden from a screen reader, and nothing when the field is optional", () => {
    expect(REQ).toBe('<abbr class="req" title="Needed" aria-hidden="true">*</abbr>');
    expect(reqMark(true)).toBe(` ${REQ}`);
    expect(reqMark(false)).toBe("");
    expect(reqMark(undefined)).toBe("");
  });
  it("is on the label of every control drawn as required, by the browser's own mark or by aria-required", () => {
    const missing = lines.filter((l) => /<(input|select|textarea)\b[^>]*\s(required\b|aria-required="true")/.test(l.text) && !exempt(l) && !/\$\{REQ\}|reqMark\(/.test(l.text)).map((l) => l.where);
    expect(missing).toEqual([]);
  });
  it("is the only mark: no screen writes its own star or a 'needed' pill", () => {
    const own = lines.filter((l) => !l.file.endsWith("required-mark.ts") && /<abbr[^>]*>\*<\/abbr>|class="gv-req"/.test(l.text)).map((l) => l.where);
    expect(own).toEqual([]);
  });
});

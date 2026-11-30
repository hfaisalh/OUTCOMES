/**
 * structure.test.ts
 *
 * What it does: keeps the code easy to find your way around (CLAUDE.md rule 9). It checks the convention, not a line count: every source file opens with a header that says what it does, every file is listed in its folder's README (the "Files" table, made by `npm run readmes`), and no file grows past a loose ceiling of 300 lines without being looked at.
 * Who calls it: `npx vitest run`, so it runs before every push. Depends on: the files under app/, modules/ and api/.
 * Data flow: reads each source file and its folder's README, and reports what is missing.
 *
 * Rules:
 * - Rule: one file, one subject, named for what it holds. A new action, rule or screen is its own file, never another block in an existing one.
 * - Rule: every file starts with a header comment that says what it does.
 * - Rule: every file is in its folder's README table. After adding, renaming or removing a file, run `npm run readmes`.
 * - Rule: 300 lines is an alarm, not a target. A file over it fails unless it is listed below. A listed file may only get smaller. A file that is one rule and simply long is added with the reason; one that mixes subjects is split by subject.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const CEILING = 300;

// --- Files over the ceiling when this test was written (29/11/26). To be split by subject when next worked on; they may only shrink ---
const OVER: Record<string, number> = {
  "app/shared/pages.ts": 413,
  "modules/01e-crm-export-adapter/export-adapter.ts": 385,
  "modules/02-project-rules/categories.ts": 359,
  "modules/02-project-rules/workflows.ts": 339,
  "modules/05-outcomes/outcomes.ts": 366,
  "modules/06-projects/projects.ts": 968,
  "modules/07-beneficiaries/sample-setup.ts": 412,
  "modules/08-assignment/assignment.ts": 307,
  "modules/09-allocation/allocation.ts": 324,
};

// --- Find every source file (tests excluded) ---
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sources(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}
const files = ["app", "modules", "api"].flatMap((d) => { try { return sources(d); } catch { return []; } });
const lines = (path: string): number => readFileSync(path, "utf8").split("\n").length - 1;

describe("structure", () => {
  it("every file opens with a header comment that says what it does", () => {
    const bad = files.filter((f) => !/^\/\*\*[\s\S]{40,}?\*\//.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });

  it("every file is listed in its folder's README (run `npm run readmes`)", () => {
    const missing = files.filter((f) => {
      const readme = join(dirname(f), "README.md");
      return !existsSync(readme) || !readFileSync(readme, "utf8").includes(`| ${f.split("/").pop()} |`);
    });
    expect(missing).toEqual([]);
  });

  it("no file is over 300 lines unless it is listed, and a listed file never grows", () => {
    const bad = files.filter((f) => lines(f) > (OVER[f] ?? CEILING)).map((f) => `${f}: ${lines(f)} lines, allowed ${OVER[f] ?? CEILING}`);
    expect(bad).toEqual([]);
  });

  it("a listed file that is now under the ceiling is taken off the list", () => {
    expect(Object.keys(OVER).filter((f) => !files.includes(f) || lines(f) <= CEILING)).toEqual([]);
  });
});

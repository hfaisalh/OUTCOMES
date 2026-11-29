/**
 * file-size.test.ts
 *
 * What it does: stops the code growing back into giant files (CLAUDE.md rule 9). Every source file must stay under 200 lines. The files that were already over when this guard was added are listed with the size they had, and may only get smaller, never bigger.
 * Who calls it: `npx vitest run`, so it runs before every push. Depends on: the files under app/, modules/ and api/.
 * Data flow: reads each source file, counts its lines, compares with the limit or its listed size.
 *
 * Rules:
 * - Rule: a new file over 200 lines fails the test. Split it by feature instead.
 * - Rule: a listed file that grows fails the test. When one is split below 200, delete its line from the list so it cannot grow back.
 * - Rule: a new action goes in its own small file and is registered in a short table, never as another block in a big function.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const LIMIT = 200;

// --- Files over the limit when the guard was added (29/11/26): they may only shrink ---
const ALLOWED: Record<string, number> = {
  "app/gifts/gift-actions.ts": 205,
  "app/setup/mapping-controller.ts": 280,
  "app/setup/workflow-events.ts": 224,
  "app/shared/pages.ts": 413,
  "modules/00-platform/handlers.ts": 282,
  "modules/00-platform/outcomes-handler.ts": 579,
  "modules/00-platform/signin-handler.ts": 227,
  "modules/01-data-mapping/pipeline.ts": 206,
  "modules/01-data-mapping/setup.ts": 238,
  "modules/01c-crm-connector/feed.ts": 263,
  "modules/01c-crm-connector/work-orders.ts": 283,
  "modules/01e-crm-export-adapter/export-adapter.ts": 385,
  "modules/02-project-rules/categories.ts": 359,
  "modules/02-project-rules/workflows.ts": 339,
  "modules/04b-commitments/commitments.ts": 221,
  "modules/05-outcomes/outcomes.ts": 366,
  "modules/06-projects/clusters.ts": 205,
  "modules/06-projects/projects.ts": 968,
  "modules/07-beneficiaries/beneficiaries.ts": 246,
  "modules/07-beneficiaries/sample-setup.ts": 412,
  "modules/08-assignment/assignment.ts": 322,
  "modules/09-allocation/allocation.ts": 331,
  "modules/12-progress/progress.ts": 203,
  "modules/19-agreements/agreements.ts": 215,
};

// --- Find every source file (tests excluded) ---
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sources(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}
const lines = (path: string): number => readFileSync(path, "utf8").split("\n").length - 1;

describe("file size", () => {
  const files = ["app", "modules", "api"].flatMap((d) => { try { return sources(d); } catch { return []; } });

  it("no file is over 200 lines unless it is listed, and a listed file never grows", () => {
    const bad = files.filter((f) => lines(f) > (ALLOWED[f] ?? LIMIT)).map((f) => `${f}: ${lines(f)} lines, allowed ${ALLOWED[f] ?? LIMIT}`);
    expect(bad).toEqual([]);
  });

  it("a listed file that is now under the limit is taken off the list", () => {
    const stale = Object.keys(ALLOWED).filter((f) => !files.includes(f) || lines(f) <= LIMIT);
    expect(stale).toEqual([]);
  });
});

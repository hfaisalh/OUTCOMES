/**
 * testing-page.test.ts
 *
 * What it does: tests the Testing checklist page (DECISIONS 510): progress, the filters, a marked check, a changed check asking again, and the box for a problem.
 * Who calls it: vitest. Depends on: testing-page.ts and the checklist in modules/35-testing.
 */
import { describe, expect, it } from "vitest";
import { ALL_CHECKS } from "../../modules/35-testing/all-checks";
import { stampOf, type Marks } from "../../modules/35-testing/checks";
import type { View } from "../shared/pages";
import { testingPage, type TestingUi } from "./testing-page";

const ui = (over: Partial<TestingUi> = {}): TestingUi => ({ show: "all", noting: "", error: "", closed: [], ...over });
const view = (qaMarks: Marks = {}): View => ({ qaMarks }) as unknown as View;
const first = ALL_CHECKS[0]!;
const works = (stamp = stampOf(first)): Marks => ({ [first.id]: { stamp, result: "works", note: "", by: "Sample Tester", at: "2026-12-04T10:00:00Z" } });

describe("the Testing checklist page", () => {
  it("shows every check in its group, with what to do and what to see", () => {
    const html = testingPage(view(), ui());
    expect(html).toContain("1. Before you start");
    expect(html.match(/class="qa-check /g)?.length).toBe(ALL_CHECKS.length);
    expect(html).toContain("<h4>Do this</h4>");
    expect(html).toContain(`<b>0</b><span>working</span>`);
  });
  it("counts a check marked as working, and hides it under Still to do", () => {
    expect(testingPage(view(works()), ui())).toContain("Marked as working by Sample Tester, 04/12/26.");
    expect(testingPage(view(works()), ui({ show: "left" })).match(/class="qa-check /g)?.length).toBe(ALL_CHECKS.length - 1);
  });
  it("asks again when the check changed since it was marked", () => {
    const html = testingPage(view(works("old-stamp")), ui());
    expect(html).toContain("Changed: check again");
    expect(html).toContain("This check changed since it was marked.");
    expect(html).toContain(`<b>1</b><span>changed, check again</span>`);
  });
  it("opens a box for what went wrong, and offers to copy problems once there is one", () => {
    expect(testingPage(view(), ui({ noting: first.id }))).toContain('data-qa-form="problem"');
    const problem: Marks = { [first.id]: { ...works()[first.id]!, result: "problem", note: "Nothing happened" } };
    const html = testingPage(view(problem), ui({ show: "problem" }));
    expect(html).toContain("Copy the problems");
    expect(html.match(/class="qa-check /g)?.length).toBe(1);
  });
});

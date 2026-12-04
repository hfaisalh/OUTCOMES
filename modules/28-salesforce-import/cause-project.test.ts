/**
 * cause-project.test.ts
 *
 * What it does: examples of reading a Salesforce activity name as a cause and a project.
 * Who calls it: npm test. Depends on: cause-project.ts.
 */

import { describe, expect, it } from "vitest";
import { causeAndProject } from "./cause-project.js";

describe("a Salesforce activity as a cause and a project", () => {
  it("takes the benefit as the cause and the rest as the project", () => {
    expect(causeAndProject("Orphan Sponsorship Aghosh Lahore", "Orphan Sponsorship")).toEqual({ cause: "Orphan Sponsorship", project: "Aghosh Lahore" });
    expect(causeAndProject("Hifz Scholarship  Sample Academy", "hifz scholarship")).toEqual({ cause: "hifz scholarship", project: "Sample Academy" });
  });
  it("gives no project for Where Most Needed: the gift is general", () => {
    expect(causeAndProject("Orphan Sponsorship Where Most Needed", "Orphan Sponsorship")).toEqual({ cause: "Orphan Sponsorship", project: "" });
  });
  it("leaves an activity alone when it does not begin with its benefit", () => {
    expect(causeAndProject("Sadqah General Aid", "Sadaqah")).toEqual({ cause: "Sadqah General Aid", project: "" });
    expect(causeAndProject("Million Meals", "General")).toEqual({ cause: "Million Meals", project: "" });
    expect(causeAndProject("Orphan Sponsorship", "Orphan Sponsorship")).toEqual({ cause: "Orphan Sponsorship", project: "" });
    expect(causeAndProject("Sample Activity", "")).toEqual({ cause: "Sample Activity", project: "" });
  });
});

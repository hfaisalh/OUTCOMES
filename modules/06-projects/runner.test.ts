/**
 * runner.test.ts
 *
 * What it does: tests which partner runs the place a beneficiary is enrolled in (DECISIONS 373), on an invented home, school and Hifz institute.
 * Who calls it: vitest. Depends on: runner.ts.
 */
import { describe, expect, it } from "vitest";
import { runnerOf } from "./runner";

const cluster = (id: string, parentId = "", partnerId?: string) => ({ id, name: id, label: "", parentId, place: "", status: "active" as const, ...(partnerId ? { partnerId } : {}) });
const project = { partnerIds: ["home-partner", "hifz-partner"], clusters: [cluster("home", "", "home-partner"), cluster("room", "home"), cluster("hifz", "", "hifz-partner"), cluster("open")] };

describe("which partner runs a place", () => {
  it("is the partner named on the top cluster, for its sub clusters too, whoever gave the child", () => {
    expect(runnerOf(project, "hifz", "home-partner")).toBe("hifz-partner");
    expect(runnerOf(project, "room", "hifz-partner")).toBe("home-partner");
  });
  it("is the only partner of a project that has one", () => {
    expect(runnerOf({ partnerIds: ["only"], clusters: [cluster("open")] }, "open", "")).toBe("only");
  });
  it("falls back to the partner the child came from when none is named and there are several", () => {
    expect(runnerOf(project, "open", "hifz-partner")).toBe("hifz-partner");
    expect(runnerOf(project, "open", "someone-else")).toBe("");
  });
  it("guesses nobody when the named partner has left the project", () => {
    expect(runnerOf({ partnerIds: ["hifz-partner"], clusters: project.clusters }, "home", "hifz-partner")).toBe("");
    expect(runnerOf(undefined, "home", "home-partner")).toBe("");
  });
});

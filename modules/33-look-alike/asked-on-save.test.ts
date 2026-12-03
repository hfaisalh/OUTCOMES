/**
 * asked-on-save.test.ts
 *
 * What it does: shows the possible-match question being asked where records are saved (DECISIONS 461): a partner, a project and a funder.
 * Each is asked once, and "Save as new" (allowSimilar) saves it. Invented names only.
 * Who calls it: vitest. Depends on: the request rules of modules/06-projects and modules/29-proposals.
 */

import { describe, expect, it } from "vitest";
import { applyProjectAction, type ProjectState } from "../06-projects/projects";
import { applyProposalAction, type Who } from "../29-proposals/actions";
import { emptyProposals } from "../29-proposals/types";
import { isPossibleMatch } from "./look-alike";

const TODAY = "2026-12-03";
const empty = (): ProjectState => ({ projects: [], nodes: [], outcomes: [], partnerTypes: [], partnerFields: [], giftProjects: [] });
const partner = (s: ProjectState, name: string, more: Record<string, unknown> = {}, projectId = "") => applyProjectAction(s, [], { action: "save-partner", projectId, copyFrom: "", profile: { name, type: "Institute" }, ...more }, TODAY)!;
const project = (s: ProjectState, name: string, more: Record<string, unknown> = {}, giftProjectId = "") => applyProjectAction(s, [], { action: "save-gift-project", giftProjectId, profile: { name }, ...more }, TODAY)!;

describe("a partner whose name looks like another's", () => {
  const one = partner(empty(), "Sample Relief Foundation").state;
  it("is asked about, and nothing is saved", () => {
    const r = partner(one, "Sample Relief Trust");
    expect(isPossibleMatch(r.error ?? "")).toBe(true);
    expect(r.error).toContain('"Sample Relief Foundation"');
    expect(r.state.projects).toHaveLength(1);
  });
  it("is saved when the person says it is a different one", () => {
    const r = partner(one, "Sample Relief Trust", { allowSimilar: true });
    expect(r.error).toBeUndefined();
    expect(r.state.projects.map((p) => p.name)).toEqual(["Sample Relief Foundation", "Sample Relief Trust"]);
  });
  it("is not asked about when it is saved again under its own name", () => {
    const two = partner(one, "Sample Relief Trust", { allowSimilar: true }).state;
    expect(partner(two, "Sample Relief Trust", {}, two.projects[1]!.id).error).toBeUndefined();
  });
  it("is still refused when the name is an exact copy, whatever the person says", () => {
    expect(partner(one, "sample relief foundation", { allowSimilar: true }).error).toContain("already a partner");
  });
});

describe("a project whose name looks like another's", () => {
  const one = project(empty(), "Example Homes Lahore").state;
  it("is asked about, then saved as new", () => {
    expect(isPossibleMatch(project(one, "Example Orphan Care Homes Lahore").error ?? "")).toBe(true);
    expect(project(one, "Example Orphan Care Homes Lahore", { allowSimilar: true }).state.giftProjects).toHaveLength(2);
  });
  it("is not asked about when the names only share a word", () => {
    expect(project(one, "Example Homes Karachi").error).toBeUndefined();
  });
});

describe("a funder whose name looks like another's", () => {
  const STAFF: Who = { side: "org", name: "Staff", canApprove: true };
  const add = (ps = emptyProposals(), name = "Sample Giving Foundation", more: Record<string, unknown> = {}) => applyProposalAction(ps, { action: "prp-funder-add", name, currency: "GBP", ...more }, STAFF, "2026-12-03T10:00:00Z")!;
  const first = add();
  const one = "error" in first ? emptyProposals() : first.value;
  it("is asked about, then saved as new", () => {
    const r = add(one, "Sample Giving Trust");
    expect("error" in r && isPossibleMatch(r.error)).toBe(true);
    const kept = add(one, "Sample Giving Trust", { allowSimilar: true });
    expect("error" in kept ? [] : kept.value.funders.map((f) => f.name)).toEqual(["Sample Giving Foundation", "Sample Giving Trust"]);
  });
  it("is asked about when it is renamed to look like another", () => {
    const kept = add(one, "Northern Wells Fund");
    const two = "error" in kept ? one : kept.value;
    const r = applyProposalAction(two, { action: "prp-funder-edit", funderId: two.funders[1]!.id, name: "Sample Giving", currency: "GBP", contacts: "" }, STAFF, "2026-12-03T10:00:00Z")!;
    expect("error" in r && isPossibleMatch(r.error)).toBe(true);
  });
});

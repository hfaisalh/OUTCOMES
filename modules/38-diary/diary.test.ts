/**
 * diary.test.ts
 *
 * What it does: tests the updates diary and how a project stands against its dates (DECISIONS 530), with invented projects. The tests double as examples.
 * Who calls it: vitest. Depends on: diary.ts, standing.ts.
 */

import { describe, expect, it } from "vitest";
import { applyDiaryAction, emptyDiary, entriesOf, latestOf, waitingByWhom, waitingList, withoutProject, type Diary } from "./diary";
import { projectStanding } from "./standing";

const P = new Set(["pumps", "houses"]);
const AT = "2027-01-20T09:00:00.000Z";
const add = (d: Diary, body: Record<string, unknown>, by = "Sample Officer", at = AT): Diary => { const r = applyDiaryAction(d, { action: "dry-add", ...body }, by, at, P); if (!r || "error" in r) throw new Error(r ? r.error : "not understood"); return r.value; };
const refusal = (d: Diary, body: Record<string, unknown>): string => { const r = applyDiaryAction(d, body, "Sample Officer", AT, P); return r && "error" in r ? r.error : ""; };

describe("how a project stands against its dates", () => {
  it("is In progress until its planned end, and Running late the day after, while still open", () => {
    expect(projectStanding({ start: "2027-01-01", plannedEnd: "2027-01-20" }, "2027-01-20")).toEqual({ id: "open", label: "In progress", days: 0 });
    expect(projectStanding({ start: "2027-01-01", plannedEnd: "2027-01-20" }, "2027-01-23")).toEqual({ id: "late", label: "Running late", days: 3 });
  });
  it("is Completed on time or Completed late once it has a finished date", () => {
    expect(projectStanding({ plannedEnd: "2027-08-31", actualEnd: "2027-08-31" }, "2027-12-01").label).toBe("Completed on time");
    expect(projectStanding({ plannedEnd: "2027-08-31", actualEnd: "2027-09-03" }, "2027-12-01")).toEqual({ id: "done-late", label: "Completed late", days: 3 });
  });
  it("says No dates when it has none, and never calls a project with no planned end late", () => {
    expect(projectStanding({}, "2027-01-01").label).toBe("No dates");
    expect(projectStanding({ start: "2024-01-01" }, "2030-01-01").label).toBe("In progress"); // a standing programme
    expect(projectStanding({ actualEnd: "2027-01-01" }, "2027-02-01").label).toBe("Completed");
    expect(projectStanding({ plannedEnd: "31/08/2027" }, "2027-12-01").label).toBe("No dates"); // a date not written as a day is no date
  });
});

describe("the updates diary", () => {
  it("keeps a dated note as typed, in any language, with its link, newest day first", () => {
    let d = add(emptyDiary(), { projectId: "pumps", date: "2027-01-12", text: "Roofing work for house 39 is in progress" });
    d = add(d, { projectId: "pumps", date: "2027-01-19", text: "تندور نمبر 4 کا کام مکمل", link: "https://drive.example.org/folder/1" });
    d = add(d, { projectId: "houses", text: "Survey complete" });
    expect(entriesOf(d, "pumps").map((e) => e.date)).toEqual(["2027-01-19", "2027-01-12"]);
    expect(latestOf(d, "pumps")?.text).toBe("تندور نمبر 4 کا کام مکمل");
    expect(latestOf(d, "pumps")?.link).toBe("https://drive.example.org/folder/1");
    expect(latestOf(d, "houses")?.date).toBe("2027-01-20"); // no date given: today
    expect(d.entries.map((e) => e.id)).toEqual(["U-00001", "U-00002", "U-00003"]);
  });
  it("refuses an empty note, a future date, a project that is not there and a link that is not https", () => {
    const d = emptyDiary();
    expect(refusal(d, { action: "dry-add", projectId: "pumps", text: " " })).toContain("Say what happened");
    expect(refusal(d, { action: "dry-add", projectId: "pumps", text: "x", date: "2027-01-21" })).toContain("future");
    expect(refusal(d, { action: "dry-add", projectId: "nowhere", text: "x" })).toContain("not found");
    expect(refusal(d, { action: "dry-add", projectId: "pumps", text: "x", link: "http://plain.example.org" })).toContain("https://");
    expect(refusal(d, { action: "dry-add", projectId: "pumps", text: "x", date: "20/01/2027" })).toContain("as a day");
    expect(applyDiaryAction(d, { action: "something-else" }, "x", AT, P)).toBeNull();
  });
});

describe("blocked, waiting for", () => {
  const start = (): Diary => {
    let d = add(emptyDiary(), { projectId: "houses", date: "2027-01-05", text: "Work stopped: payment late", waitingFor: "Accounts" });
    d = add(d, { projectId: "pumps", date: "2027-01-15", text: "Codes for 14 pumps still pending", waitingFor: "UK office" });
    d = add(d, { projectId: "pumps", date: "2027-01-18", text: "Expense summary asked for", waitingFor: "accounts" });
    return add(d, { projectId: "pumps", date: "2027-01-19", text: "Plaster done" });
  };
  it("lists every open wait, longest first, with the days waited", () => {
    const list = waitingList(start(), "2027-01-20");
    expect(list.map((w) => [w.entry.waitingFor, w.days])).toEqual([["Accounts", 15], ["UK office", 5], ["accounts", 2]]);
  });
  it("adds the list up by who is waited for, whatever the capitals", () => {
    expect(waitingByWhom(waitingList(start(), "2027-01-20"))).toEqual([{ who: "Accounts", items: 2, longest: 15 }, { who: "UK office", items: 1, longest: 5 }]);
  });
  it("clears a wait once, keeping the day and who cleared it", () => {
    const d = start(), r = applyDiaryAction(d, { action: "dry-done", id: "U-00001" }, "Sample Manager", AT, P);
    if (!r || "error" in r) throw new Error("not cleared");
    expect(r.value.entries[0]).toMatchObject({ clearedAt: "2027-01-20", clearedBy: "Sample Manager" });
    expect(waitingList(r.value, "2027-01-20").length).toBe(2);
    expect(refusal(r.value, { action: "dry-done", id: "U-00001" })).toContain("already cleared");
    expect(refusal(d, { action: "dry-done", id: "U-00004" })).toContain("not waiting");
  });
  it("removes an entry, and drops a project's entries with the project", () => {
    const d = start(), r = applyDiaryAction(d, { action: "dry-remove", id: "U-00002" }, "x", AT, P);
    if (!r || "error" in r) throw new Error("not removed");
    expect(r.value.entries.length).toBe(3);
    expect(withoutProject(d, "pumps").entries.map((e) => e.projectId)).toEqual(["houses"]);
  });
});

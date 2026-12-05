/**
 * reports.test.ts
 *
 * What it does: shows by example what a period report and a completion report say (DECISIONS 532), from an invented winter appeal.
 * Who calls it: `npx vitest run modules/41-project-reports`. Depends on: the files of this folder, and the diary and distribution shapes.
 */

import { describe, expect, it } from "vitest";
import type { DiaryEntry } from "../38-diary/diary.js";
import type { DistributionEvent } from "../40-distributions/distributions.js";
import { completionReport, saveCompletion } from "./completion-report.js";
import { periodReport } from "./period-report.js";
import { byCurrency, monthSpan, reportText, type ReportInput, type ReportSection, type ReportWork } from "./report.js";

const w = (key: string, over: Partial<ReportWork> = {}): ReportWork => ({ key, itemName: "Winter pack", quantity: 100, paidDate: "2027-01-05", excluded: false, delivered: false, complete: false, lineTotal: 500000, currency: "PKR", ...over });
const e = (id: string, date: string, place: string, over: Partial<DistributionEvent> = {}): DistributionEvent => ({ id, projectId: "winter", date, place, lead: "", reached: 100, reachedKind: "households", counts: [{ what: "Winter packs", number: 100 }], by: "Sample Officer", at: `${date}T10:00:00.000Z`, ...over });
const u = (id: string, date: string, text: string, over: Partial<DiaryEntry> = {}): DiaryEntry => ({ id, projectId: "winter", date, text, by: "Sample Officer", at: `${date}T10:00:00.000Z`, ...over });
const input = (over: Partial<ReportInput> = {}): ReportInput => ({
  orgName: "Sample Relief", project: { name: "Winter appeal", place: "Sample District", lead: "Sample Lead", start: "2027-01-01", plannedEnd: "2027-02-10" }, paidBy: "Source", today: "2027-03-01",
  work: [w("a", { delivered: true, complete: true }), w("b", { paidDate: "2027-02-03", quantity: 50, lineTotal: 250000, delivered: true }), w("x", { excluded: true })],
  events: [e("D1", "2027-01-20", "Sample Town"), e("D2", "2027-02-04", "Sample Village", { reached: 50, counts: [{ what: "winter packs", number: 50 }], link: "https://drive.example.org/f/2" })],
  entries: [u("U1", "2027-01-15", "Packs ordered"), u("U2", "2027-01-28", "Trucks delayed", { waitingFor: "Transport" }), u("U3", "2027-02-02", "Trucks arrived", { link: "https://drive.example.org/f/1" })],
  orders: [{ id: "SO-0001", name: "Winter packs", sourceName: "Zakat pool", day: "2027-01-05", value: 500000, currency: "PKR" }], ...over,
});
const section = (r: { sections: ReportSection[] }, heading: string): ReportSection => r.sections.find((s) => s.heading === heading)!;
const fact = (s: ReportSection, k: string): string | undefined => s.facts?.find(([key]) => key === k)?.[1];

describe("the period report (PPR)", () => {
  const r = periodReport(input(), "2027-01");
  it("is one calendar month, named in words", () => {
    expect(monthSpan("2027-02")).toEqual({ from: "2027-02-01", to: "2027-02-28", label: "February 2027" });
    expect(r.title).toBe("Winter appeal: progress report, January 2027");
    expect(fact(section(r, "Summary"), "Standing")).toBe("In progress"); // as at the end of January, before the planned end
  });
  it("counts the work that came in during the month, and leaves an excluded payment out", () => {
    const s = section(r, "Work received in the period");
    expect(fact(s, "Work orders")).toBe("1");
    expect(s.tables![0]!.rows).toEqual([["Winter pack", "1", "100"]]);
    expect(fact(s, "Value, for reference")).toBe("PKR 500,000");
  });
  it("adds up the month's distributions, beside the total to date", () => {
    const s = section(r, "Distributions in the period");
    expect(fact(s, "Reached")).toBe("100 households");
    expect(s.tables![0]!.rows).toEqual([["Winter packs", "100", "100"]]);
    const feb = section(periodReport(input(), "2027-02"), "Distributions in the period");
    expect(feb.tables![0]!.rows).toEqual([["winter packs", "50", "150"]]); // to date is to the end of February
  });
  it("lists the month's updates in order, and what was being waited for at its end", () => {
    expect(section(r, "Updates in the period").lines).toEqual(["15/01/27: Packs ordered", "28/01/27: Trucks delayed (waiting for Transport)"]);
    expect(section(r, "Waiting for").lines).toEqual(["Transport, since 28/01/27 (3 days)"]);
    expect(section(r, "Source orders approved in the period").tables![0]!.rows[0]).toEqual(["Winter packs (SO-0001)", "Zakat pool", "05/01/27", "PKR 500,000"]);
  });
  it("says so when a section has nothing, and reads the same for a past month whenever it is made", () => {
    const empty = periodReport(input({ work: [], events: [], entries: [], orders: [] }), "2027-01");
    expect(empty.sections.map((s) => s.none ?? "")).toEqual(["", "No new work in this period.", "No work orders yet.", "None recorded.", "No updates were recorded in this period.", "Nothing is waited for."]);
    expect(periodReport(input({ today: "2027-06-01" }), "2027-01").sections).toEqual(r.sections);
  });
  it("shows a wait that ended in the month, with how long it lasted", () => {
    const ended = input({ entries: [u("U2", "2027-01-28", "Trucks delayed", { waitingFor: "Transport", clearedAt: "2027-02-02" })] });
    expect(section(periodReport(ended, "2027-02"), "Waiting for").lines).toEqual(["Ended: Transport, after 5 days, on 02/02/27"]);
    expect(section(periodReport(ended, "2027-01"), "Waiting for").lines).toEqual(["Transport, since 28/01/27 (3 days)"]); // still open at the end of January
  });
});

describe("the completion report (PCR)", () => {
  const done = input({ project: { name: "Winter appeal", start: "2027-01-01", plannedEnd: "2027-02-10", actualEnd: "2027-02-14" } });
  it("says how the project ended against its own dates", () => {
    const s = section(completionReport(done), "Summary");
    expect(fact(s, "Result")).toBe("Completed late by 4 days");
    expect(fact(s, "Time taken")).toBe("45 days");
    expect(fact(section(completionReport(input()), "Summary"), "Result")).toBe("Not finished yet");
  });
  it("adds up everything delivered", () => {
    const s = section(completionReport(done), "What was delivered");
    expect(fact(s, "Work orders")).toBe("2");
    expect(fact(s, "Reached")).toBe("150 households");
    expect(s.tables!.map((t) => t.head[0])).toEqual(["Item ordered", "Given out", "Place"]);
  });
  it("sets the approved value against the actual cost a person typed, in the same currency only", () => {
    const saved = saveCompletion({}, { projectId: "winter", actual: "700000", currency: "pkr", note: "From  the ledger" }, "Sample Finance", "2027-02-20T09:00:00.000Z", new Set(["winter"]));
    if ("error" in saved) throw new Error(saved.error);
    const s = section(completionReport(done, saved.value["winter"]), "Money, for reference");
    expect(s.facts).toEqual([["Approved", "PKR 750,000"], ["Actual cost", "PKR 700,000"], ["Remaining", "PKR 50,000"], ["Note", "From the ledger"], ["Figure given by", "Sample Finance, 20/02/27"]]);
    expect(fact(section(completionReport(done, { ...saved.value["winter"]!, actual: 800000 }), "Money, for reference"), "Over the approved amount")).toBe("PKR 50,000");
    expect(fact(section(completionReport(done, { ...saved.value["winter"]!, currency: "GBP" }), "Money, for reference"), "Remaining")).toContain("another currency");
    expect(saveCompletion({}, { projectId: "winter", actual: "", currency: "PKR" }, "x", "y", new Set(["winter"]))).toEqual({ error: "Give the actual cost as a number, 0 or more." });
    expect(saveCompletion({}, { projectId: "winter", actual: 5, currency: "rupees" }, "x", "y", new Set(["winter"]))).toEqual({ error: "Give the currency as three letters, such as PKR." });
    expect(byCurrency([{ value: 1, currency: "GBP" }, { value: 2, currency: "PKR" }, { value: 3, currency: "GBP" }])).toEqual([{ currency: "GBP", value: 4 }, { currency: "PKR", value: 2 }]);
  });
  it("lists the evidence links and what is still open", () => {
    const r = completionReport(done);
    expect(section(r, "Evidence").lines).toEqual(["02/02/27, Update: https://drive.example.org/f/1", "04/02/27, Distribution at Sample Village: https://drive.example.org/f/2"]);
    expect(section(r, "Still open").lines).toEqual(["1 work order not yet completed and reported", "Waiting for Transport, since 28/01/27"]);
  });
  it("shows the evidence checklist when one is kept, and what is owed stays open", () => {
    const r = completionReport({ ...done, evidence: { in: ["Photos", "Bills"], owed: ["Report"], na: ["Videos"], words: "2 of 3 in, 1 owed" } });
    expect(section(r, "Evidence").facts).toEqual([["Checklist", "2 of 3 in, 1 owed"], ["In", "Photos, Bills"], ["Owed", "Report"], ["Not needed", "Videos"]]);
    expect(section(r, "Still open").lines).toContain("Evidence owed: Report");
  });
  it("copies as plain text, a heading for each section", () => {
    const text = reportText(completionReport(done));
    expect(text.startsWith("Winter appeal: completion report\nSample Relief. Made on 01/03/27.")).toBe(true);
    expect(text).toContain("WHAT WAS DELIVERED");
    expect(text).toContain("Place | Distributions | People | Households");
  });
});

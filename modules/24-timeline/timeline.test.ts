/**
 * timeline.test.ts
 *
 * What it does: tests the timelines of a gift, a beneficiary and an outcome (DECISIONS 353): every stage appears, newest first, the change log is merged without listing a step twice, a step whose record is gone is remembered, older data still has a timeline, and who sees what. Invented data only.
 * Who calls it: vitest. Depends on: timeline.ts, fixture.ts and summary.ts.
 */
import { describe, expect, it } from "vitest";
import { DONOR, logEntry, SECRET_LINK, SECRET_SUBJECT, state } from "./fixture";
import { summariseChange } from "./summary";
import { keysFor, timelineOfBeneficiary, timelineOfGift, timelineOfOutcome } from "./timeline";
import { STAGES } from "./types";
import type { AccessOutcome } from "../25-report-page/types";

const stages = (t: { events: { stage: string }[] }): Set<string> => new Set(t.events.map((e) => e.stage));
const texts = (t: { events: { text: string }[] }): string => t.events.map((e) => e.text).join(" | ");

describe("the timeline of a gift", () => {
  const t = timelineOfGift(state(), "sub:601");

  it("shows every stage the gift went through, in plain words", () => {
    for (const s of ["gift", "payment", "assignment", "confirmation", "allocation", "delivery", "review", "report", "complete", "feedback", "communication", "release"]) expect(stages(t), s).toContain(s);
    expect(texts(t)).toContain(`Gift received from ${DONOR} for Orphan Sponsorship (payment 1 of 12)`);
    expect(texts(t)).toContain("Assigned to Sample Care Partners (batch 1)");
    expect(texts(t)).toContain("Sample Care Partners rejected the gift: No room this month");
    expect(texts(t)).toContain("Sample Care Partners confirmed the gift");
    expect(texts(t)).toContain("Phase done: Basic details");
    expect(texts(t)).toContain("Sent back to the partner: The photo is missing");
    expect(texts(t)).toContain("Reviewed and approved");
    expect(texts(t)).toContain("Allocation to Sample Beneficiary 023 ended: A person moved it to another beneficiary");
    expect(texts(t)).toContain("Progress report to Sample Supporter A");
  });

  it("is newest first, and names who took each step where the record says", () => {
    const at = t.events.map((e) => e.at);
    expect([...at].sort().reverse()).toEqual(at);
    expect(t.events.find((e) => e.text.startsWith("Reviewed"))?.who).toBe("Sam Manager");
    expect(t.events.find((e) => e.text.startsWith("Assigned"))?.who).toBe("the system");
    expect(t.events.find((e) => e.text.startsWith("Sample Care Partners rejected"))).toMatchObject({ status: "Rejected", tone: "bad", who: "Pat Partner" });
  });

  it("uses only stages that the filter knows", () => {
    const known = new Set(STAGES.map((s) => s.id as string));
    expect(t.events.every((e) => known.has(e.stage))).toBe(true);
  });

  it("never lists an event twice, and says plainly what the log cannot tell it when there is no log", () => {
    expect(new Set(t.events.map((e) => e.id)).size).toBe(t.events.length);
    expect(t.notes[0]).toContain("change log is not kept here");
  });
});

describe("a plan with no end", () => {
  it("says the payment number, never 'of Indefinitely'", () => {
    const open = state({ workOrders: [{ key: "S1", paidDate: "2026-07-01", supporterName: DONOR, itemName: "Orphan Sponsorship", subscriptionId: "601", instalmentNumber: "3", instalmentCount: "Indefinitely" }] });
    const text = timelineOfGift(open, "sub:601").events.map((e) => e.text).join(" | ");
    expect(text).toContain("(payment 3)");
    expect(text).not.toContain("Indefinitely");
  });
});

describe("the change log", () => {
  it("gives the maker of a step the record does not name, and does not list the step twice", () => {
    const manual = logEntry({ section: "assignments", key: "L20", change: "added", by: "Alex Admin", fields: { partnerId: "P-1", batch: "1", how: "manual", at: "2026-08-21T09:00:00.000Z" } });
    const t = timelineOfGift(state({ changes: [manual] }), "L20");
    const assigned = t.events.filter((e) => e.stage === "assignment");
    expect(assigned).toHaveLength(1);
    expect(assigned[0]?.who).toBe("Alex Admin");
  });

  it("remembers a step whose record has been taken away, and the taking away", () => {
    const fields = { partnerId: "P-1", answer: "confirmed", at: "2026-07-05T08:00:00.000Z", by: "Pat Partner" };
    const t = timelineOfGift(state({ confirmations: [], changes: [logEntry({ section: "confirmations", key: "sub:601", change: "added", at: "2026-07-05T08:00:01.000Z", fields }), logEntry({ section: "confirmations", key: "sub:601", change: "removed", at: "2026-09-20T08:00:00.000Z", by: "Sam Manager", fields })] }), "sub:601");
    expect(t.events.find((e) => e.text === "Sample Care Partners confirmed the gift")?.source).toBe("log");
    expect(t.events.find((e) => e.status === "Taken back")).toMatchObject({ who: "Sam Manager", stage: "confirmation" });
  });

  it("does not call an update a removal: a record removed and added again in the same save is one record", () => {
    const f = { partnerId: "P-1", enrolmentId: "EN-0001", kind: "beneficiary", parts: "1", how: "manual", at: "2026-08-15T09:00:00.000Z" };
    const save = "2026-09-20T08:00:00.000Z";
    const t = timelineOfGift(state({ changes: [logEntry({ section: "allocations", key: "sub:601", change: "removed", at: save, fields: f }), logEntry({ section: "allocations", key: "sub:601", change: "added", at: save, fields: { ...f, to: "2026-09-19", endReason: "paused" } })] }), "sub:601");
    expect(t.events.some((e) => e.status === "Taken back")).toBe(false);
  });

  it("says how many steps carry no name when there is a log, and nothing when every step is named", () => {
    expect(timelineOfGift(state({ changes: [] }), "L20").notes.join(" ")).toContain("not logged when taken");
    const named = logEntry({ section: "assignments", key: "L20", change: "added", fields: { partnerId: "P-1", how: "manual", at: "2026-08-21T09:00:00.000Z", batch: "1" } });
    const out = logEntry({ section: "allocations", key: "L20", change: "added", fields: { kind: "outcome", outcomeRef: "PMP-0007", how: "auto", at: "2026-08-25T09:00:00.000Z" } });
    expect(timelineOfGift(state({ changes: [named, out] }), "L20").notes).toEqual([]);
  });
});

describe("older data", () => {
  it("still has a timeline from the dates on the records, with no log at all", () => {
    const t = timelineOfGift(state({ progress: [], outbox: [], confirmations: [] }), "sub:601");
    expect(t.events.length).toBeGreaterThan(3);
    expect(t.events.every((e) => e.who === "" || ["the system", "Sam Manager", "Pat Partner"].includes(e.who))).toBe(true);
  });
  it("is empty, not invented, for a gift nothing has happened to", () => {
    expect(timelineOfGift(state(), "nothing-here").events).toEqual([]);
  });
});

describe("the timeline of a beneficiary and of an outcome", () => {
  const b = timelineOfBeneficiary(state(), "B-0001");
  const o = timelineOfOutcome(state(), "PMP-0007");

  it("shows the child's own journey: registered, enrolled, the gift allocated to them and what followed", () => {
    expect(texts(b)).toContain("Registered");
    expect(texts(b)).toContain("Enrolled for Orphan Sponsorship in Aghosh Orphan Home");
    expect(texts(b)).toContain("Allocated to Sample Beneficiary 022");
    expect(texts(b)).toContain("Phase done: Basic details");
  });
  it("never names another beneficiary the same gift went to", () => {
    expect(texts(b)).not.toContain("Sample Beneficiary 023");
    expect(texts(timelineOfBeneficiary(state(), "B-0002"))).not.toContain("Sample Beneficiary 022");
  });
  it("shows the outcome's gifts and phases", () => {
    expect(texts(o)).toContain("Allocated to outcome PMP-0007");
    expect(texts(o)).toContain("Phase done: In delivery");
  });
  it("tells staff that a report went to the sponsor and its status, and never a donor name, email, link, subject or token", () => {
    expect(texts(b)).toContain("Progress report to the sponsor");
    expect(b.events.find((e) => e.stage === "communication")?.status).toBe("Sent");
    for (const t of [b, o]) {
      const all = JSON.stringify(t);
      for (const secret of [DONOR, "Sample Supporter B", SECRET_LINK, SECRET_SUBJECT, "token0001", "@"]) expect(all, secret).not.toContain(secret);
    }
  });
  it("does not link an event to the page it is already on", () => {
    expect(b.events.some((e) => e.link?.kind === "beneficiary")).toBe(false);
    expect(o.events.some((e) => e.link?.kind === "outcome")).toBe(false);
    expect(timelineOfGift(state(), "sub:601").events.some((e) => e.link?.kind === "beneficiary")).toBe(true);
  });
  it("asks the change log for these keys only", () => {
    expect(keysFor("gift", "sub:601", state())).toEqual(["sub:601"]);
    expect(keysFor("beneficiary", "B-0001", state())).toEqual(["B-0001", "EN-0001", "sub:601"]);
    expect(keysFor("outcome", "PMP-0007", state())).toEqual(["L20"]);
  });
});

describe("a partner's timeline", () => {
  const p = timelineOfGift(state(), "sub:601", "partner", "P-1");

  it("holds the partner's own work: assignment, its answer, allocation, phases, review and a rejection with its reason", () => {
    for (const s of ["assignment", "confirmation", "allocation", "delivery", "review"]) expect(stages(p), s).toContain(s);
    expect(texts(p)).toContain("Sent back to the partner: The photo is missing");
  });
  it("holds no payment, report, feedback, completion or message, and no donor detail", () => {
    for (const s of ["gift", "payment", "report", "complete", "feedback", "communication", "register"]) expect(stages(p), s).not.toContain(s);
    const all = JSON.stringify(p);
    for (const secret of [DONOR, "Sample Supporter B", SECRET_LINK, SECRET_SUBJECT, "token0001", "@", "sponsor"]) expect(all, secret).not.toContain(secret);
    expect(p.notes).toEqual([]);
  });
  it("shows nothing of another partner's work", () => {
    const other = state({ assignments: [{ key: "sub:601", partnerId: "P-2", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-02T09:00:00.000Z" }], partners: [{ id: "P-1", name: "Sample Care Partners" }, { id: "P-2", name: "Another Partner" }] });
    expect(texts(timelineOfGift(other, "sub:601", "partner", "P-1"))).not.toContain("Another Partner");
  });
});

describe("the change summary", () => {
  it("keeps a short list of facts and never a beneficiary's details", () => {
    const s = summariseChange({ at: "2026-09-20T08:00:00.000Z", by: "Sam", action: "ben-set", section: "beneficiaries", key: "B-0001", change: "added", record: { id: "B-0001", name: "Sample Beneficiary 022", dob: "2016-04-02", idNumber: "X1", area: "Aghosh", notes: "private", status: "active" } });
    expect(s?.fields).toEqual({ status: "active" });
    expect(JSON.stringify(s)).not.toMatch(/Sample Beneficiary|2016|X1|Aghosh|private/);
  });
  it("gives nothing for a section no timeline shows", () => {
    expect(summariseChange({ at: "a", by: "b", action: "c", section: "partnerCosts", key: "k", change: "added", record: { amount: 5 } })).toBeNull();
    expect(summariseChange({ at: "a", by: "b", action: "c", section: "templates", key: "k", change: "added", record: { html: "<p>x</p>" } })).toBeNull();
  });
});

describe("the report page in the timeline (DECISIONS 355)", () => {
  const base = state();
  const log: { at: string; outcome: AccessOutcome }[] = [{ at: "2026-09-05T10:00:00.000Z", outcome: "wrong" }, { at: "2026-09-05T10:01:00.000Z", outcome: "locked" }, { at: "2026-09-06T08:00:00.000Z", outcome: "opened" }, { at: "2026-09-07T08:00:00.000Z", outcome: "revoked" }, { at: "2026-09-08T08:00:00.000Z", outcome: "reissued" }];
  const withLog = state({ outbox: base.outbox.map((i, n) => (n === 0 ? { ...i, access: { passwordHash: "scrypt$secret$hash", passwordPlain: "maple-river-stone-4827", revokedAt: "", code: { hash: "c0de", expiresAt: "", tries: 0 }, log, opened: 1, lastOpenedAt: "2026-09-06T08:00:00.000Z", reissued: 1 } } : i)) });

  it("shows when the donor opened the report, and when a link was locked, switched off or made new, but not each wrong try", () => {
    const t = timelineOfGift(withLog, "sub:601");
    expect(texts(t)).toContain("The donor opened the report");
    expect(texts(t)).toContain("The report link was locked after wrong tries");
    expect(texts(t)).toContain("The report link was switched off");
    expect(texts(t)).toContain("A new report link was made");
    expect(texts(t)).not.toMatch(/wrong try|wrong password/i);
  });
  it("says the sponsor, not the donor's name, on a beneficiary or outcome timeline, and holds no secret anywhere", () => {
    const b = timelineOfBeneficiary(withLog, "B-0001");
    expect(texts(b)).toContain("The sponsor opened the report");
    const all = JSON.stringify([timelineOfGift(withLog, "sub:601"), b, timelineOfOutcome(withLog, "PMP-0007")]);
    expect(all).not.toMatch(/scrypt|maple-river|c0de|passwordHash|passwordPlain/);
  });
  it("is never in a partner's timeline: the partner's state holds no outbox at all", async () => {
    const { partnerTimelineState } = await import("./partner");
    expect(partnerTimelineState.toString()).toContain("outbox: []");
  });
});

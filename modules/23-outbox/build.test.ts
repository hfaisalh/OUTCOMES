/**
 * build.test.ts
 *
 * What it does: tests what the outbox finds due (DECISIONS 352): each kind of message with its trigger, nothing made twice, old news left alone, a missing template reported, and the privacy of the words that go into a message. Invented data only.
 * Who calls it: vitest. Depends on: build.ts, fixture.ts and the catalogue.
 */
import { describe, expect, it } from "vitest";
import { FIELDS } from "../22-templates/fields";
import { buildInstructions } from "./build";
import { FULL_LIBRARY, READY_FOR_REPORT, step, world } from "./fixture";
import { addInstructions } from "./outbox";
import { emptyOutbox, type Instruction } from "./types";
import { randomToken } from "./token";

const ids = (r: { fresh: Instruction[] }): string[] => r.fresh.map((i) => i.id);
const done = (key: string, at: string) => [step(key, "phase", "basic-details", "2026-08-01"), step(key, "phase", "in-delivery", "2026-08-05"), step(key, "phase", "delivered", "2026-08-10"), step(key, "stage", "review", "2026-08-12"), step(key, "stage", "report", at), step(key, "stage", "complete", at)];

describe("a progress report", () => {
  it("is made for a gift whose next step is its report, from the template its workflow uses", () => {
    const r = buildInstructions(world(), []);
    const i = r.fresh.find((x) => x.kind === "report")!;
    expect(i.id).toBe("report:sub:601:1");
    expect(i.templateName).toBe("Sponsorship progress report");
    expect(i.donorId).toBe("D-1");
    expect(i.donorName).toBe("Sample Supporter A");
    expect(i.subject).toContain("Orphan Sponsorship");
    expect(i.sendDate).toBe("2026-11-29");
    expect(i.status).toBe("queued");
    expect(i.flags).toMatchObject({ first_report: true, last_report: false, behind: false, has_photo: false });
    expect(i.mergeValues).toMatchObject({ supporter: "Sample Supporter A", amount: "GBP 20 a month", since: "01/07/26", partner: "Sample Care Partners", project: "Aghosh Orphan Home", organisation: "Sample Foundation", next_due: "28/02/27" }); // a repeating report says when the donor hears next: one cycle (91 days) after this one
  });

  it("is not made while the gift is still with the partner, or before a repeating report is due", () => {
    expect(ids(buildInstructions(world({ progress: [] }), []))).toEqual([]);
    const second = [...READY_FOR_REPORT, step("sub:601", "stage", "report", "2026-08-15"), step("sub:601", "stage", "complete", "2026-08-16")];
    expect(ids(buildInstructions(world({ progress: second, today: "2026-10-01" }), []))).toEqual([]); // round 2 falls due 91 days after 16/08/26
    expect(ids(buildInstructions(world({ progress: second, today: "2026-11-20" }), []))).toEqual(["report:sub:601:2"]);
  });

  it("is the last report for a gift paid once, and shows the shared outcome", () => {
    const pump = [step("L20", "phase", "basic-details", "2026-08-30"), step("L20", "phase", "in-delivery", "2026-09-20"), step("L20", "phase", "delivered", "2026-10-01"), step("L20", "stage", "review", "2026-10-05")];
    const r = buildInstructions(world({ progress: pump }), []);
    const i = r.fresh.find((x) => x.giftKey === "L20" && x.kind === "report")!;
    expect(i.templateName).toBe("Delivered once report");
    expect(i.flags).toMatchObject({ last_report: true, first_report: true });
    expect(i.mergeValues["outcome_ref"]).toBe("PMP-0007");
  });
});

describe("a reminder about payments", () => {
  it("is made while the gift is behind and within its grace days, once for each missed payment", () => {
    const r = buildInstructions(world({ behind: { "sub:601": 10 } }), []);
    const i = r.fresh.find((x) => x.kind === "reminder")!;
    expect(i.id).toBe("reminder:sub:601:2026-11-19");
    expect(i.templateName).toBe("Missed payment reminder");
    expect(i.flags["behind"]).toBe(true);
    expect(i.mergeValues["grace_days"]).toBe("15");
    // the next day the same payment is one day more behind, and it is still the same missed payment: no second reminder
    expect(ids(buildInstructions(world({ today: "2026-11-30", behind: { "sub:601": 11 } }), [i])).filter((x) => x.startsWith("reminder"))).toEqual([]);
  });

  it("is left to the released notice once the grace days have passed, and never made for a gift paid once", () => {
    expect(ids(buildInstructions(world({ behind: { "sub:601": 20 } }), [])).filter((x) => x.startsWith("reminder"))).toEqual([]);
    expect(ids(buildInstructions(world({ behind: { L20: 5 } }), [])).filter((x) => x.startsWith("reminder"))).toEqual([]);
  });
});

describe("what happened, told only while it is recent", () => {
  const ended = (reason: string, to: string) => world({ allocations: [{ key: "sub:601", kind: "beneficiary", enrolmentId: "EN-0001", outcomeRef: "", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-03T00:00:00.000Z", to, endReason: reason as never }] });

  it("a released place makes the released notice", () => {
    expect(ids(buildInstructions(ended("released", "2026-11-20"), []))).toContain("released:sub:601:2026-11-20");
    expect(ids(buildInstructions(ended("released", "2026-09-01"), []))).not.toContain("released:sub:601:2026-09-01");
  });

  it("a completed plan makes the renewal invitation with the day the place is kept until", () => {
    const r = buildInstructions(ended("completed", "2026-11-10"), []);
    const i = r.fresh.find((x) => x.kind === "renewal")!;
    expect(i.id).toBe("renewal:sub:601:2026-11-10");
    expect(i.mergeValues["renew_by"]).toBe("09/01/27");
    expect(ids(buildInstructions(ended("completed", "2026-09-01"), []))).not.toContain("renewal:sub:601:2026-09-01");
  });

  it("work that completes asks for feedback, and feedback is followed by the invitation to continue", () => {
    const complete = world({ progress: [...done("L20", "2026-11-25"), ...READY_FOR_REPORT] });
    expect(ids(buildInstructions(complete, []))).toContain("feedback:L20");
    expect(buildInstructions(complete, []).fresh.find((x) => x.id === "feedback:L20")!.templateName).toBe("Feedback request");
    const asked = world({ progress: [...done("L20", "2026-11-25"), step("L20", "stage", "feedback", "2026-11-27")] });
    expect(ids(buildInstructions(asked, []))).toContain("continue:L20");
    expect(ids(buildInstructions(asked, []))).not.toContain("feedback:L20");
  });

  it("a living gift that stops asks for feedback too", () => {
    expect(ids(buildInstructions(ended("cancelled", "2026-11-20"), []))).toContain("feedback:sub:601");
  });
});

describe("making each one once", () => {
  it("building twice, or building after a status changed, makes nothing new and changes no status", () => {
    const first = buildInstructions(world(), []);
    const box = addInstructions(emptyOutbox(), first.fresh, "2026-11-29T09:00:00.000Z").value;
    const sent = { ...box, records: box.records.map((i) => ({ ...i, status: "sent" as const })) };
    expect(buildInstructions(world(), sent.records).fresh).toEqual([]);
    expect(addInstructions(sent, first.fresh, "2026-11-29T09:00:00.000Z")).toMatchObject({ added: 0, value: sent });
  });

  it("makes a token only for an instruction it really makes", () => {
    let made = 0;
    const input = world({ newToken: () => `t${++made}` });
    const first = buildInstructions(input, []);
    expect(made).toBe(first.fresh.length);
    buildInstructions(input, first.fresh);
    expect(made).toBe(first.fresh.length);
  });

  it("an unguessable token is long and different every time", () => {
    const all = new Set(Array.from({ length: 500 }, () => randomToken()));
    expect(all.size).toBe(500);
    expect([...all][0]!.length).toBeGreaterThanOrEqual(32);
    expect([...all][0]).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("a template that is missing", () => {
  it("is reported, never made up, and says what to do", () => {
    const noStarters = FULL_LIBRARY.records.filter((t) => t.starter !== "sponsorship-released");
    const r = buildInstructions(world({ library: noStarters, allocations: [{ key: "sub:601", kind: "beneficiary", enrolmentId: "EN-0001", outcomeRef: "", giftProjectId: "GP-1", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-03T00:00:00.000Z", to: "2026-11-20", endReason: "released" }] }), []);
    expect(r.skipped).toEqual([{ kind: "released", giftKey: "sub:601", why: expect.stringContaining("Load the full set") }]);
    expect(r.fresh.some((i) => i.kind === "released")).toBe(false);
  });
});

describe("privacy of the words", () => {
  it("every message carries every catalogue field and nothing else, with the first name only and no contact detail", () => {
    const r = buildInstructions(world(), []);
    for (const i of r.fresh) {
      expect(Object.keys(i.mergeValues).sort()).toEqual(FIELDS.map((f) => f.id).sort());
      expect(i.email).toBe("");
      const all = JSON.stringify(i);
      expect(all).not.toMatch(/@|Beneficiary 022|\bphone\b|\bpassport\b/i);
    }
    expect(r.fresh.find((x) => x.kind === "report")!.mergeValues["beneficiary_first_name"]).toBe("Sample");
  });
});

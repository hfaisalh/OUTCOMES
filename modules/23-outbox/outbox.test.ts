/**
 * outbox.test.ts
 *
 * What it does: tests the requests that change the outbox (DECISIONS 352): mark sent or failed, remove only a queued one, the settings and their checks, the cap, and which gifts get their Report step recorded when a report is marked sent. Invented data only.
 * Who calls it: vitest. Depends on: outbox.ts, progress-link.ts, facts.ts, build.ts and fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { buildInstructions } from "./build";
import { gatherFacts } from "./facts";
import { NOW, READY_FOR_REPORT, step, world } from "./fixture";
import { addInstructions, applyOutboxAction, capOutbox, markStatus } from "./outbox";
import { reportStepKeys } from "./progress-link";
import { emptyOutbox, MAX_RECORDS, type Instruction } from "./types";

const fresh = buildInstructions(world({ behind: { "sub:601": 3 } }), []).fresh;
const box = addInstructions(emptyOutbox(), fresh, NOW).value;
const act = (b: Record<string, unknown>, from = box) => applyOutboxAction(from, b, "2026-11-30T00:00:00.000Z") as { value: typeof box; error?: string; message: string };

describe("the requests", () => {
  it("marks messages sent or failed, and says what it did", () => {
    const r = act({ action: "obx-mark", status: "sent", ids: [fresh[0]!.id], note: "done" });
    expect(r.value.records.find((i) => i.id === fresh[0]!.id)).toMatchObject({ status: "sent", statusNote: "done", statusAt: "2026-11-30T00:00:00.000Z" });
    expect(r.message).toBe("1 marked sent.");
    expect(act({ action: "obx-mark", status: "queued", ids: [fresh[0]!.id] }).error).toContain("sent or failed");
    expect(act({ action: "obx-mark", status: "sent", ids: [] }).error).toContain("at least one");
    expect(act({ action: "obx-mark", status: "sent", ids: [fresh[0]!.id] }, r.value).message).toBe("Nothing changed.");
  });

  it("removes only a queued message", () => {
    const sent = act({ action: "obx-mark", status: "sent", ids: [fresh[0]!.id] }).value;
    expect(act({ action: "obx-remove", ids: [fresh[0]!.id] }, sent).error).toContain("Only a queued");
    const r = act({ action: "obx-remove", ids: [fresh[1]!.id] }, sent);
    expect(r.value.records.map((i) => i.id)).not.toContain(fresh[1]!.id);
    expect(r.value.records).toHaveLength(fresh.length - 1);
  });

  it("saves the two addresses and refuses one that is not https", () => {
    expect(act({ action: "obx-settings", baseUrl: "https://reports.example.org/", givingUrl: "", organisation: " Sample Foundation " }).value.settings).toEqual({ baseUrl: "https://reports.example.org/", givingUrl: "", organisation: "Sample Foundation", protection: "code", keepDonorEmail: false });
    expect(act({ action: "obx-settings", baseUrl: "http://reports.example.org", givingUrl: "", organisation: "" }).error).toContain("https://");
    expect(act({ action: "obx-settings", baseUrl: "", givingUrl: "javascript:alert(1)", organisation: "" }).error).toContain("giving page");
    expect(applyOutboxAction(box, { action: "tpl-save" }, NOW)).toBeNull();
  });

  it("a status only moves forward: sent is never undone", () => {
    const sent = markStatus(box, [fresh[0]!.id], "sent", NOW).value;
    expect(markStatus(sent, [fresh[0]!.id], "failed", NOW).changed).toBe(0);
  });
});

describe("the cap", () => {
  const many = (n: number, status: Instruction["status"], at: string): Instruction[] => Array.from({ length: n }, (_, k) => ({ ...fresh[0]!, id: `${status}-${at}-${k}`, status, statusAt: at }));
  it("keeps 5000, dropping sent ones first and the oldest sent first, never a queued or failed one", () => {
    const records = [...many(10, "queued", "2026-11-01T00:00:00.000Z"), ...many(5, "failed", "2026-01-01T00:00:00.000Z"), ...many(MAX_RECORDS - 15, "sent", "2026-10-01T00:00:00.000Z"), ...many(3, "sent", "2025-01-01T00:00:00.000Z"), ...many(2, "sent", "2026-11-20T00:00:00.000Z")];
    const kept = capOutbox(records, NOW);
    expect(kept).toHaveLength(MAX_RECORDS);
    expect(kept.filter((i) => i.status === "queued")).toHaveLength(10);
    expect(kept.filter((i) => i.status === "failed")).toHaveLength(5);
    expect(kept.some((i) => i.statusAt.startsWith("2025"))).toBe(false); // the oldest sent went
    expect(kept.filter((i) => i.statusAt.startsWith("2026-11-20"))).toHaveLength(2);
  });
});

describe("recording the report step once a report is sent", () => {
  const facts = (progress = READY_FOR_REPORT) => gatherFacts(world({ progress }));
  const report = fresh.find((i) => i.kind === "report")!;

  it("names the gift when Report is its next step and the round matches", () => {
    expect(reportStepKeys([report], facts())).toEqual(["sub:601"]);
  });

  it("does nothing for a feedback request, a reminder, a wrong round, a step that is not next, or a second time", () => {
    expect(reportStepKeys([{ ...report, kind: "feedback" }, { ...report, kind: "reminder" }], facts())).toEqual([]);
    expect(reportStepKeys([{ ...report, round: 2 }], facts())).toEqual([]);
    expect(reportStepKeys([report], facts(READY_FOR_REPORT.slice(0, 3)))).toEqual([]); // the review is not taken yet
    expect(reportStepKeys([report], facts([...READY_FOR_REPORT, step("sub:601", "stage", "report", "2026-11-29")]))).toEqual([]); // already taken
  });
});

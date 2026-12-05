/**
 * request.test.ts
 *
 * What it does: tests the one function the server and the demo both run for the Communications page (DECISIONS 352): build, download, mark, results, remove, settings, and what it says when a request is not understood or has nothing to do. Invented data only.
 * Who calls it: vitest. Depends on: request.ts and fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { FULL_LIBRARY, NOW, world } from "./fixture";
import { applyOutboxRequest, type Outcome, type World } from "./request";
import { emptyOutbox } from "./types";

const w = (over: Partial<World> = {}): World => ({ box: emptyOutbox(), gather: world(), library: FULL_LIBRARY.records, graceDays: 15, renewalDays: 60, orgName: "Sample Foundation", extras: [], newToken: (() => { let n = 0; return () => `tok${++n}`; })(), ...over });
const ok = (o: Outcome | null) => o as Exclude<Outcome, { error: string }>;

describe("one request after another", () => {
  it("builds, downloads (marking exported and counting), marks sent and records the Report step", () => {
    const built = ok(applyOutboxRequest(w(), { action: "obx-build" }, "Sam", NOW));
    expect(built.note.message).toBe("1 message made. The report page address is not set yet, so the links are not complete: set it under Where the links point before you download.");
    expect(built.box.settings.organisation).toBe("");
    // Rule (decision 514): nothing is downloaded until a person has approved it.
    expect(applyOutboxRequest(w({ box: built.box }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW)).toEqual({ error: "1 message waits for approval. Approve it first, then download." });
    const approved = ok(applyOutboxRequest(w({ box: built.box }), { action: "obx-approve", ids: [built.box.records[0]!.id] }, "Sam", NOW));
    expect(approved.note.message).toBe("1 message approved. It can now be sent or downloaded.");
    expect(approved.box.records[0]!.approved).toEqual({ by: "Sam", at: NOW });
    const file = ok(applyOutboxRequest(w({ box: approved.box }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW));
    expect(file.exported).toBe(1);
    expect(file.box.records[0]!.status).toBe("exported");
    expect(file.file!.content).toContain("Sample Foundation");
    const sent = ok(applyOutboxRequest(w({ box: file.box }), { action: "obx-mark", status: "sent", ids: [built.box.records[0]!.id] }, "Sam", NOW));
    expect(sent.note.message).toContain("The Report step was recorded for 1 gift");
    expect(sent.progress!.some((r) => r.key === "sub:601" && r.id === "report")).toBe(true);
  });

  it("says what is wrong instead of guessing", () => {
    expect(applyOutboxRequest(w(), { action: "obx-export" }, "Sam", NOW)).toEqual({ error: "There is nothing waiting to download." });
    expect(applyOutboxRequest(w(), { action: "obx-export", ids: [] }, "Sam", NOW)).toEqual({ error: "Choose at least one message." });
    expect(applyOutboxRequest(w(), { action: "obx-results", rows: [{ id: "x", status: "odd" }] }, "Sam", NOW)).toEqual({ error: "The file has no rows with a status of sent or failed." });
    expect(applyOutboxRequest(w(), { action: "something-else" }, "Sam", NOW)).toBeNull();
    expect(applyOutboxRequest(w(), { action: "obx-mark", status: "queued", ids: ["a"] }, "Sam", NOW)).toEqual({ error: "A message can be marked sent or failed." });
  });
});

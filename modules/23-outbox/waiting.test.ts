/**
 * waiting.test.ts
 *
 * What it does: tests how many messages wait for a person (DECISIONS 353): queued and due today or earlier, nothing else. Invented messages only.
 * Who calls it: vitest. Depends on: waiting.ts and types.ts.
 */
import { describe, expect, it } from "vitest";
import { emptyOutbox, type Instruction, type Outbox } from "./types";
import { waitingCount } from "./waiting";

const one = (id: string, status: Instruction["status"], sendDate: string): Instruction => ({ id, status, sendDate } as Instruction);
const box = (records: Instruction[]): Outbox => ({ ...emptyOutbox(), records });

describe("waitingCount", () => {
  it("counts a queued message due today or earlier", () => {
    expect(waitingCount(box([one("a", "queued", "2026-11-29"), one("b", "queued", "2026-11-01")]), "2026-11-29")).toBe(2);
  });
  it("does not count one due in the future, or one already exported, sent or failed", () => {
    const records = [one("a", "queued", "2026-12-01"), one("b", "exported", "2026-11-01"), one("c", "sent", "2026-11-01"), one("d", "failed", "2026-11-01")];
    expect(waitingCount(box(records), "2026-11-29")).toBe(0);
  });
  it("is zero when there is no outbox", () => {
    expect(waitingCount(undefined, "2026-11-29")).toBe(0);
  });
});

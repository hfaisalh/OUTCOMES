/** approval.test.ts: approving messages before they leave (decision 514), with the invented organisation of fixture.ts. Doubles as an example. */
import { describe, expect, it } from "vitest";
import { applyApproval, isApproved, mayLeave, needsApproval, setApproval } from "./approval";
import { buildInstructions } from "./build";
import { FULL_LIBRARY, NOW, world } from "./fixture";
import { addInstructions, emptyOutbox, markStatus } from "./outbox";

const made = buildInstructions({ ...world(), library: FULL_LIBRARY.records, settings: { baseUrl: "https://reports.example.org", givingUrl: "", organisation: "Sample Foundation" }, graceDays: 15, renewalDays: 60, nowIso: NOW, newToken: () => "tok" }, []).fresh;
const box = () => addInstructions(emptyOutbox(), made, NOW).value;
const first = made[0]!.id;

describe("approving a message", () => {
  it("starts unapproved: it waits, and may not leave", () => {
    const i = box().records[0]!;
    expect([isApproved(i), needsApproval(i), mayLeave(i)]).toEqual([false, true, false]);
  });
  it("approves exactly the messages named, with who and when", () => {
    const r = setApproval(box(), [first], true, "Sample Admin", NOW);
    expect(r.changed).toBe(1);
    expect(r.value.records[0]!.approved).toEqual({ by: "Sample Admin", at: NOW });
    expect(mayLeave(r.value.records[0]!)).toBe(true);
    expect(r.value.records.slice(1).every((i) => !isApproved(i))).toBe(true); // the others are untouched
  });
  it("withdraws an approval while the message still waits", () => {
    const approved = setApproval(box(), [first], true, "Sample Admin", NOW).value;
    const r = setApproval(approved, [first], false, "Sample Admin", NOW);
    expect(r.changed).toBe(1);
    expect(needsApproval(r.value.records[0]!)).toBe(true);
  });
  it("leaves a message that has already left as it is", () => {
    const sent = markStatus(box(), [first], "sent", NOW).value;
    expect(setApproval(sent, [first], true, "Sample Admin", NOW)).toMatchObject({ changed: 0, left: 1 });
    expect(needsApproval(sent.records[0]!)).toBe(false); // a sent message is a record: it is not asked for an approval
  });
});

describe("the request obx-approve", () => {
  it("says how many were approved, and how many were left as they were", () => {
    const once = applyApproval(box(), { ids: [first] }, "Sample Admin", NOW) as { value: ReturnType<typeof box>; message: string };
    expect(once.message).toBe("1 message approved. It can now be sent or downloaded.");
    const again = applyApproval(once.value, { ids: made.map((i) => i.id) }, "Sample Admin", NOW);
    if (made.length > 1) expect((again as { message: string }).message).toContain("1 message left as it was.");
  });
  it("refuses with words when nothing is chosen or nothing would change", () => {
    expect(applyApproval(box(), { ids: [] }, "Sample Admin", NOW)).toEqual({ error: "Choose at least one message." });
    expect(applyApproval(box(), { ids: [first], off: true }, "Sample Admin", NOW)).toEqual({ error: "Nothing to withdraw: the chosen messages are not approved, or have already left." });
  });
});

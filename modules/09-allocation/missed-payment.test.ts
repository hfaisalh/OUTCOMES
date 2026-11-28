/** missed-payment.test.ts: the rule for a sponsor who has not paid (DECISIONS 74, 339). Invented data only. */
import { describe, expect, it } from "vitest";
import type { Commitment } from "../04b-commitments/commitments.js";
import type { Allocation, Allocations } from "./allocation.js";
import { approveRelease, asksForNoPlace, behindByKey, keepWaiting, paymentState, partnerNotice, pendingReleases, reportReminder, tidyHolds } from "./missed-payment.js";

const plan = (id: string, nextDue: string, over: Partial<Commitment> = {}): Commitment => ({ subscriptionId: id, nextDue, planStatus: "active", planned: null, paid: 3, planPaid: 3, ...over } as Commitment);
const place = (key: string, over: Partial<Allocation> = {}): Allocation => ({ key, kind: "beneficiary", enrolmentId: `e-${key}`, outcomeRef: "", giftProjectId: "gp", partnerId: "p1", itemId: "i", parts: 3, from: "2026-01-01", ...over } as Allocation);
const alloc = (records: Allocation[]): Allocations => ({ records, counter: 0 });
const TODAY = "2026-11-28";

describe("how far behind a gift is", () => {
  it("counts the days since the next payment was due, and lists only gifts that are behind", () => {
    const b = behindByKey([plan("a", "2026-11-20"), plan("b", "2026-12-01"), plan("c", "2026-10-01", { planStatus: "paused" })], TODAY);
    expect(b).toEqual({ "sub:a": 8 });
  });
  it("is on time, behind inside the grace days, or due for a manager's answer", () => {
    expect(paymentState(0, 15)).toBe("on-time");
    expect(paymentState(15, 15)).toBe("behind"); // the grace days are allowed in full
    expect(paymentState(16, 15)).toBe("release-due");
  });
});

describe("the list a manager works from", () => {
  const behind = { "sub:a": 30, "sub:b": 20, "sub:c": 10 };
  it("lists only gifts holding a place that are past the grace days, most overdue first", () => {
    const recs = [place("sub:a"), place("sub:b"), place("sub:c"), place("sub:z")];
    expect(pendingReleases(recs, behind, 15, [], TODAY)).toEqual([{ key: "sub:a", days: 30 }, { key: "sub:b", days: 20 }]);
  });
  it("ignores an outcome and a place that has already ended", () => {
    const recs = [place("sub:a", { kind: "outcome" }), place("sub:b", { to: "2026-11-01", endReason: "moved" })];
    expect(pendingReleases(recs, behind, 15, [], TODAY)).toEqual([]);
  });
  it("leaves a gift off the list while it is being kept waiting, and brings it back afterwards", () => {
    const hold = [{ key: "sub:a", until: "2026-12-03", by: "Sam", at: "x" }];
    expect(pendingReleases([place("sub:a")], behind, 15, hold, TODAY)).toEqual([]);
    expect(pendingReleases([place("sub:a")], behind, 15, hold, "2026-12-03")).toHaveLength(1);
  });
});

describe("approving a release", () => {
  it("ends the place with the reason released, keeps it as history, and frees nothing else", () => {
    const r = approveRelease(alloc([place("sub:a"), place("sub:b")]), { "sub:a": 30 }, 15, "sub:a", TODAY);
    expect("value" in r && r.value.records.find((x) => x.key === "sub:a")).toMatchObject({ to: TODAY, endReason: "released" });
    expect("value" in r && r.value.records.find((x) => x.key === "sub:b")?.to).toBeUndefined();
  });
  it("refuses a gift that is not due, such as a sponsor who has just paid", () => {
    expect(approveRelease(alloc([place("sub:a")]), {}, 15, "sub:a", TODAY)).toEqual({ error: "That release is not due." });
    expect(approveRelease(alloc([place("sub:a")]), { "sub:a": 10 }, 15, "sub:a", TODAY)).toEqual({ error: "That release is not due." });
  });
  it("ends every place of a gift that is spread over several", () => {
    const r = approveRelease(alloc([place("sub:a"), place("sub:a", { enrolmentId: "e2" })]), { "sub:a": 30 }, 15, "sub:a", TODAY);
    expect("value" in r && r.value.records.every((x) => x.endReason === "released")).toBe(true);
  });
});

describe("keeping a release waiting", () => {
  it("holds the question for the days chosen, and records who chose it", () => {
    const r = keepWaiting([], "sub:a", 7, TODAY, "Sam", "t");
    expect(r).toEqual({ value: [{ key: "sub:a", until: "2026-12-05", by: "Sam", at: "t" }] });
  });
  it("replaces an earlier choice for the same gift", () => {
    const first = keepWaiting([], "sub:a", 7, TODAY, "Sam", "t");
    const second = "value" in first ? keepWaiting(first.value, "sub:a", 14, TODAY, "Sam", "t") : first;
    expect("value" in second && second.value).toHaveLength(1);
  });
  it("takes only 1 to 90 whole days", () => {
    for (const bad of [0, 91, 2.5, "x", -1]) expect(keepWaiting([], "k", bad, TODAY, "S", "t")).toHaveProperty("error");
  });
  it("forgets a hold that has passed, or whose payment arrived", () => {
    const holds = [{ key: "sub:a", until: "2026-12-05", by: "S", at: "t" }, { key: "sub:b", until: "2026-12-05", by: "S", at: "t" }, { key: "sub:c", until: "2026-11-01", by: "S", at: "t" }];
    expect(tidyHolds(holds, { "sub:a": 30, "sub:c": 30 }, 15, TODAY).map((h) => h.key)).toEqual(["sub:a"]);
  });
});

describe("what changes for the gift and the people", () => {
  it("asks for no new place only beyond the grace days", () => {
    expect(asksForNoPlace(15, 15)).toBe(false);
    expect(asksForNoPlace(16, 15)).toBe(true);
    expect(asksForNoPlace(undefined, 15)).toBe(false);
  });
  it("puts the detach reminder in a report while behind, even inside the grace days, and not otherwise", () => {
    expect(reportReminder(3)).toContain("detached from your sponsorship");
    expect(reportReminder(0)).toBe("");
  });
  it("tells a partner only that the payment is behind, with nothing about the donor", () => {
    expect(partnerNotice(0, 15)).toBe("");
    expect(partnerNotice(1, 15)).toBe("Payment behind by 1 day. The place is kept for now.");
    expect(partnerNotice(20, 15)).toContain("deciding whether to release");
  });
});

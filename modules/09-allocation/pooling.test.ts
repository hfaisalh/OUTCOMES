/** pooling.test.ts: several gifts funding one outcome (DECISIONS 341). Invented data only. */
import { describe, expect, it } from "vitest";
import type { Allocation } from "./allocation.js";
import { findPool, joinWhy, poolState } from "./pooling.js";

const out = (key: string, ref: string, over: Partial<Allocation> = {}): Allocation => ({ key, kind: "outcome", enrolmentId: "", outcomeRef: ref, giftProjectId: "gp", itemId: "I11", parts: 1, how: "auto", at: "2026-11-01T00:00:00Z", pooled: true, ...over });
const partnerOf = () => "trust";
const gift = { itemId: "I11", giftProjectId: "gp", partnerId: "trust", parts: 1 };

describe("which outcome a gift joins", () => {
  it("joins an open outcome of the same benefit, project and partner that has room", () => {
    expect(findPool([out("G1", "OUT-0001")], gift, 3, partnerOf)).toEqual({ ref: "OUT-0001", held: 1, whole: 3 });
  });
  it("chooses the fullest outcome that fits, so one is finished before the next, and the older on a tie", () => {
    const recs = [out("G1", "OUT-0001"), out("G2", "OUT-0002"), out("G3", "OUT-0002"), out("G4", "OUT-0003")];
    expect(findPool(recs, gift, 4, partnerOf)?.ref).toBe("OUT-0002");
    expect(findPool([out("G1", "OUT-0001"), out("G4", "OUT-0003")], gift, 4, partnerOf)?.ref).toBe("OUT-0001");
  });
  it("starts a new outcome when none fits the units left, or the benefit, project or partner differs", () => {
    expect(findPool([out("G1", "OUT-0001", { parts: 2 })], { ...gift, parts: 2 }, 3, partnerOf)).toBeUndefined(); // 2 + 2 > 3
    expect(findPool([out("G1", "OUT-0001", { itemId: "I99" })], gift, 3, partnerOf)).toBeUndefined();
    expect(findPool([out("G1", "OUT-0001", { giftProjectId: "other" })], gift, 3, partnerOf)).toBeUndefined();
    expect(findPool([out("G1", "OUT-0001")], gift, 3, () => "someone-else")).toBeUndefined();
  });
  it("never shares a gift that is already a whole outcome, or when sharing is off", () => {
    expect(findPool([out("G1", "OUT-0001")], { ...gift, parts: 3 }, 3, partnerOf)).toBeUndefined();
    expect(findPool([out("G1", "OUT-0001")], gift, 3, partnerOf, false)).toBeUndefined();
  });
  it("counts only live gifts, so a cancelled one opens room again", () => {
    const recs = [out("G1", "OUT-0001"), out("G2", "OUT-0001", { to: "2026-11-20", endReason: "cancelled" })];
    expect(findPool(recs, gift, 3, partnerOf)?.held).toBe(1);
    expect(findPool([out("G1", "OUT-0001", { to: "2026-11-20", endReason: "cancelled" })], gift, 3, partnerOf)).toBeUndefined(); // nothing live to join
  });
});

describe("older outcomes", () => {
  it("never joins an outcome that was made before sharing, one gift to one outcome", () => {
    expect(findPool([out("G1", "OUT-0001", { pooled: undefined })], gift, 3, partnerOf)).toBeUndefined();
  });
});

describe("how far an outcome is funded", () => {
  it("is collecting until the units reach the whole", () => {
    expect(poolState(2, 3)).toBe("collecting");
    expect(poolState(3, 3)).toBe("funded");
  });
  it("says what joining does", () => {
    expect(joinWhy({ ref: "OUT-0001", held: 1, whole: 3 }, 1)).toBe("Joins OUT-0001, which holds 1 of 3 units. With this gift it holds 2.");
    expect(joinWhy({ ref: "OUT-0001", held: 2, whole: 3 }, 1)).toContain("and is funded");
  });
});

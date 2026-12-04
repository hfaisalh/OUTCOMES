/**
 * kept.test.ts
 *
 * What it does: examples of removing a beneficiary without losing them (DECISIONS 508): who may remove, the record kept whole, what a page is told before a record is opened, opening with a logged reason, putting back, and erasing for good with a legal reason. Invented people only.
 * Who calls it: vitest. Depends on: kept.ts, beneficiaries.ts and erasure.ts.
 */

import { describe, expect, it } from "vitest";
import { addBeneficiary, applyBeneficiaryAction, emptyRegister, type Register } from "./beneficiaries";
import { eraseBeneficiary } from "./erasure";
import { enteredByOf, keptOf, keptSummaries, openKept, removeRefusal, removeToKept, restoreKept, withoutKept } from "./kept";

const AT = "2026-12-04T10:00:00Z";
const val = <T extends { value: Register } | { error: string }>(r: T): Register => { if ("error" in r) throw new Error(r.error); return r.value; };
// PRS-0001 entered by staff and given to partner p1; PRS-0002 entered by partner p1.
function sample(): Register {
  let reg = val(addBeneficiary(emptyRegister(), "person", { name: "Sample Amina", dob: "2015-03-12", idNumber: "B-1", partnerId: "p1" }, false, "2026-12-01", "staff"));
  reg = val(addBeneficiary(reg, "person", { name: "Sample Bilal", dob: "2014-01-02", idNumber: "B-2", partnerId: "p1", partnerRef: "THEIRS-7" }, false, "2026-12-01", "partner"));
  return reg;
}
const staff = { side: "staff" as const, name: "Sample Staff" };
const partner = { side: "partner" as const, name: "Sample Partner Admin", partnerId: "p1" };
const why = { reason: "left", note: "" };

describe("who entered a record, and so who may remove it", () => {
  it("is what the record says, and for an older record follows the partner's own ID on it", () => {
    const [a, b] = sample().records;
    expect([enteredByOf(a!), enteredByOf(b!)]).toEqual(["staff", "partner"]);
    expect(enteredByOf({ partnerId: "p1", partnerRef: "THEIRS-9" })).toBe("partner");
    expect(enteredByOf({ partnerId: "p1", partnerRef: "" })).toBe("staff");
    expect(enteredByOf({ partnerId: "", partnerRef: "" })).toBe("staff");
  });
  it("lets staff remove what staff entered and the partner what it entered, and tells the other side who can", () => {
    const [a, b] = sample().records;
    expect([removeRefusal(a!, staff), removeRefusal(b!, partner)]).toEqual(["", ""]);
    expect(removeRefusal(b!, staff, "Sample Orphan Care")).toBe("Sample Bilal was entered by Sample Orphan Care, so only they can remove the record. You can switch Active off instead.");
    expect(removeRefusal(a!, partner)).toContain("entered by the organisation");
    expect(removeRefusal(b!, { ...partner, partnerId: "p2" })).toBe("That beneficiary was not found."); // another partner learns nothing
  });
  it("records staff as the one who entered a record made through the page's request", () => {
    const made = applyBeneficiaryAction(emptyRegister(), { action: "ben-add", kind: "person", name: "Sample Carla" });
    expect(made && "value" in made && made.value.records[0]!.enteredBy).toBe("staff");
  });
});

describe("removing: out of the lists, kept", () => {
  it("keeps the whole record with who removed it, when and why", () => {
    const reg = val(removeToKept(sample(), "PRS-0001", 0, staff, { reason: "asked", note: "Guardian wrote in" }, AT));
    expect(reg.records.map((r) => r.id)).toEqual(["PRS-0002"]);
    expect(keptOf(reg)).toEqual([{ record: expect.objectContaining({ id: "PRS-0001", name: "Sample Amina", idNumber: "B-1" }), reason: "asked", note: "Guardian wrote in", by: "Sample Staff", side: "staff", at: AT, opened: [] }]);
  });
  it("needs a reason, and words for another reason", () => {
    expect(removeToKept(sample(), "PRS-0001", 0, staff, { reason: "", note: "" }, AT)).toEqual({ error: "Choose why the record is being removed." });
    expect(removeToKept(sample(), "PRS-0001", 0, staff, { reason: "other", note: " " }, AT)).toEqual({ error: "Say the reason in a few words." });
  });
  it("refuses while they are enrolled: the enrolment is ended first, so the gift can go to another beneficiary", () => {
    expect(removeToKept(sample(), "PRS-0001", 1, staff, why, AT)).toEqual({ error: "Sample Amina is enrolled 1 time. End the enrolment first, so the gift can go to another beneficiary, then remove the record." });
  });
  it("refuses the side that did not enter the record", () => {
    expect(removeToKept(sample(), "PRS-0002", 0, staff, why, AT)).toHaveProperty("error");
    expect(removeToKept(sample(), "PRS-0001", 0, partner, why, AT)).toHaveProperty("error");
    expect(val(removeToKept(sample(), "PRS-0002", 0, partner, why, AT)).records.map((r) => r.id)).toEqual(["PRS-0001"]);
  });
  it("never gives a removed record's ID to anyone else", () => {
    const reg = val(removeToKept(sample(), "PRS-0002", 0, partner, why, AT));
    expect(val(addBeneficiary({ ...reg, counters: {} }, "person", { name: "Sample Dawud" })).records.at(-1)!.id).toBe("PRS-0003");
  });
});

describe("what a page is sent, and opening a kept record", () => {
  const removed = () => val(removeToKept(sample(), "PRS-0001", 0, staff, why, AT));
  it("sends nothing that says who the person is until the record is opened", () => {
    const sent = withoutKept(removed());
    expect(sent).not.toHaveProperty("kept");
    expect(sent.keptList).toEqual([{ id: "PRS-0001", kind: "person", reason: "left", side: "staff", at: AT, opened: 0 }]);
    expect(JSON.stringify(sent)).not.toContain("Sample Amina");
  });
  it("opens only with a reason, and writes who, when and why on the record", () => {
    expect(openKept(removed(), "PRS-0001", "Sample Admin", "why", AT)).toHaveProperty("error");
    const o = openKept(removed(), "PRS-0001", "Sample Admin", "Inquiry from the partner", "2029-05-01T09:00:00Z");
    if ("error" in o) throw new Error(o.error);
    expect(o.kept.record.name).toBe("Sample Amina");
    expect(o.kept.opened).toEqual([{ at: "2029-05-01T09:00:00Z", by: "Sample Admin", reason: "Inquiry from the partner" }]);
    expect(keptSummaries(o.value)[0]!.opened).toBe(1);
  });
  it("puts a record back as it was, inactive", () => {
    const back = val(restoreKept(removed(), "PRS-0001"));
    expect(back.records.find((r) => r.id === "PRS-0001")).toMatchObject({ name: "Sample Amina", idNumber: "B-1", status: "inactive", enteredBy: "staff" });
    expect(keptOf(back)).toEqual([]);
  });
});

describe("erasing for good, only when the law requires it", () => {
  const none = { records: [], counters: {} } as never;
  it("needs the legal reason as well as the typed ID", () => {
    expect(eraseBeneficiary(sample(), none, none, "PRS-0001", "PRS-0001", "")).toEqual({ error: "Say the legal reason for erasing this record for good. Records are otherwise kept: remove it from the lists instead." });
  });
  it("erases a kept record too, leaving nothing of it", () => {
    const removed = val(removeToKept(sample(), "PRS-0001", 0, staff, why, AT));
    const gone = eraseBeneficiary(removed, none, none, "PRS-0001", "PRS-0001", "Court order 12 of 2030");
    if ("error" in gone) throw new Error(gone.error);
    expect(JSON.stringify(gone.register)).not.toContain("Sample Amina");
    expect(keptOf(gone.register)).toEqual([]);
  });
});

/**
 * removed-card.test.ts
 *
 * What it does: tests the "Removed records" card and the shared Remove block (DECISIONS 508) with invented people: nothing identifying before a record is opened, the reason asked for, the opened record read only, and the line shown to the side that cannot remove.
 * Who calls it: vitest. Depends on: removed-card.ts, remove-block.ts and the kept-record rules.
 */
import { describe, expect, it } from "vitest";
import { addBeneficiary, emptyRegister, type Register } from "../../modules/07-beneficiaries/beneficiaries";
import { openKept, removeToKept, withoutKept } from "../../modules/07-beneficiaries/kept";
import { removeBlockHtml } from "./remove-block";
import { removedCard, type RemovedUi } from "./removed-card";

const ui = (over: Partial<RemovedUi> = {}): RemovedUi => ({ asking: "", opened: null, error: "", ...over });
function removed(): Register {
  const made = addBeneficiary(emptyRegister(), "person", { name: "Sample Amina", dob: "2015-03-12", idNumber: "B-1" }, false, "2026-12-01", "staff");
  if ("error" in made) throw new Error(made.error);
  const r = removeToKept(made.value, "PRS-0001", 0, { side: "staff", name: "Sample Staff" }, { reason: "left", note: "" }, "2026-12-04T10:00:00Z");
  if ("error" in r) throw new Error(r.error);
  return r.value;
}

describe("the Removed records card", () => {
  it("is not shown when nothing was removed", () => {
    expect(removedCard(emptyRegister(), ui(), "2026-12-04")).toBe("");
  });
  it("lists a removed record by ID and reason only, as the server sends it", () => {
    const html = removedCard(withoutKept(removed()), ui(), "2026-12-04");
    expect(html).toContain("<b>PRS-0001</b>");
    expect(html).toContain("Left the programme");
    expect(html).not.toContain("Sample Amina");
    expect(html).toContain('data-rmv="ask" data-id="PRS-0001"');
  });
  it("asks why before opening, and shows an opened record read only with who opened it", () => {
    expect(removedCard(withoutKept(removed()), ui({ asking: "PRS-0001" }), "2026-12-04")).toContain("Why do you need to open it?");
    const o = openKept(removed(), "PRS-0001", "Sample Admin", "Inquiry from the partner", "2029-05-01T09:00:00Z");
    if ("error" in o) throw new Error(o.error);
    const html = removedCard(withoutKept(o.value), ui({ opened: o.kept }), "2029-05-01");
    expect(html).toContain("<h3>Sample Amina</h3>");
    expect(html).toContain(`by Sample Admin, "Inquiry from the partner"`);
    expect(html).toContain('data-rmv="back" data-id="PRS-0001"');
    expect(html).not.toContain("<input id="); // nothing can be edited
  });
});

describe("the Remove block", () => {
  it("offers the reasons and says the record is kept", () => {
    const html = removeBlockHtml({ prefix: "rg", name: "Sample Amina", button: 'data-bn="remove"' });
    expect(html).toContain('id="rg-rm-reason"');
    expect(html).toContain("Entered by mistake");
    expect(html).toContain("are not deleted");
    expect(html).toContain('data-bn="remove"');
  });
  it("shows only who can remove, to the side that did not enter the record", () => {
    const html = removeBlockHtml({ prefix: "rg", name: "Sample Bilal", button: 'data-bn="remove"', refused: "Entered by Sample Orphan Care, so only they can remove this record." });
    expect(html).toContain("only they can remove");
    expect(html).not.toContain("<button");
  });
});

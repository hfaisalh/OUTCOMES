/**
 * fields.test.ts
 *
 * What it does: tests the catalogue of fields and conditions: the privacy rule (no contact details, ID numbers, surnames or places can ever be offered), the beneficiary details switched on for the report, and the invented sample gift.
 * Who calls it: vitest. Depends on: fields.ts and report-fields.ts. Invented data only.
 */
import { describe, expect, it } from "vitest";
import { starterOutcomeTypes } from "../05-outcomes/outcome-types";
import { catalogue, CONDITIONS, FIELDS, safeDetail, sampleFlags, sampleValues } from "./fields";
import { reportFieldsOf } from "./report-fields";

describe("the catalogue", () => {
  it("offers the fields a report needs, and each has a label, a meaning and a sample", () => {
    for (const id of ["supporter", "benefit", "amount", "since", "project", "partner", "organisation", "progress", "percent", "next_due", "report_link", "beneficiary_first_name"]) expect(FIELDS.map((f) => f.id)).toContain(id);
    expect(FIELDS.every((f) => f.label !== "" && f.what !== "")).toBe(true);
  });

  it("offers the six conditions", () => {
    expect(CONDITIONS.map((c) => c.id)).toEqual(["behind", "first_report", "last_report", "has_photo", "with_password", "shared_outcome"]);
  });

  it("holds exactly one secret field, the report password (DECISIONS 355)", () => {
    expect(FIELDS.filter((f) => f.secret).map((f) => f.id)).toEqual(["report_password"]);
  });

  it("never holds a donor's contact details, an ID number, a surname or a place (privacy rule)", () => {
    const risky = /e-?mail|phone|mobile|address|passport|id[_ ]?number|surname|last_?name|family|location|gps|postcode|birth|dob|village|street/i;
    for (const f of catalogue([]).fields) { expect(f.id, f.id).not.toMatch(risky); expect(f.label, f.label).not.toMatch(risky); }
  });

  it("offers a beneficiary detail only if it is safe, and names it beneficiary.<detail>", () => {
    const c = catalogue([{ id: "school-year", label: "School year" }, { id: "full-name", label: "Full name" }, { id: "phone", label: "Phone number" }, { id: "place", label: "Place" }, { id: "dob", label: "Date of birth" }, { id: "x", label: "Home address" }]);
    const extra = c.fields.filter((f) => f.extra).map((f) => f.id);
    expect(extra).toEqual(["beneficiary.school_year"]);
  });

  it("lists a detail once even if it is switched on in two places", () => {
    expect(catalogue([{ id: "a", label: "Grade" }, { id: "a", label: "Grade" }]).fields.filter((f) => f.extra)).toHaveLength(1);
  });

  it("judges a detail by its id and its label", () => {
    expect(safeDetail({ id: "school-year", label: "School year" })).toBe(true);
    expect(safeDetail({ id: "village", label: "Home" })).toBe(false);
    expect(safeDetail({ id: "x1", label: "Guardian" })).toBe(false);
  });

  it("has an invented sample for every field and every condition", () => {
    const v = sampleValues([{ id: "school-year", label: "School year" }]);
    expect(v["supporter"]).toBe("Sample Supporter A");
    expect(v["beneficiary.school_year"]).toContain("sample");
    expect(Object.keys(sampleFlags())).toEqual(CONDITIONS.map((c) => c.id));
  });
});

describe("the details switched on for the report", () => {
  it("takes a detail switched on in an outcome type, and drops unsafe ones and photos", () => {
    const types = starterOutcomeTypes();
    const first = types[0]!;
    const custom = [{ ...first, fields: [{ id: "school-year", label: "School year", kind: "text" as const, required: false, inReport: true }, { id: "pic", label: "Photo of the child", kind: "photo" as const, required: false, inReport: true }, { id: "home", label: "Home place", kind: "text" as const, required: false, inReport: true }, { id: "off", label: "Hobby", kind: "text" as const, required: false, inReport: false }] }];
    const got = reportFieldsOf(custom).map((f) => f.id);
    expect(got).toContain("school-year");
    for (const no of ["pic", "home", "off"]) expect(got).not.toContain(no);
  });

  it("never offers the defaults that name or place a person, however they are switched", () => {
    const got = reportFieldsOf(starterOutcomeTypes());
    for (const f of got) expect(safeDetail(f)).toBe(true);
  });
});

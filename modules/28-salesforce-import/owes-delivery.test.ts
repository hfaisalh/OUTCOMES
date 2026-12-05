/**
 * owes-delivery.test.ts
 *
 * What it does: shows how the upload decides that a Salesforce line owes a delivery (DECISIONS 465): the line's own tag, else the answer for its benefit,
 * and a benefit nobody answered for is asked about, never skipped quietly. Invented data only.
 * Who calls it: vitest. Depends on: adapter.ts and files.ts.
 */
import { describe, expect, it } from "vitest";
import { adaptSalesforce, SKIP, type SfOptions } from "./adapter";
import { recogniseFiles, type SfRecord } from "./files";

// --- Sample data ---
let n = 0;
const gift = (benefit: string, over: Record<string, string> = {}): SfRecord => ({
  Name: `GTD-${String(++n).padStart(4, "0")}`, "Legacy Donor Name": "100001 - Ms Sample Person", "Legacy Reference No.": `R-${n}`, "Donation Date": "05/10/2026", Status: "Paid", "Converted Original Amount": "180.00",
  "Payment Method": "Cash", Channel: "Centre", "Outcome Activity: Name": `${benefit} appeal`, "Outcome Activity: Benefit: Benefit Name": benefit,
  Intention: "Sadaqah", "Website Order Id": "-", "Gift Commitment: Name": "-", Quantity: "1.00", ...over,
});
const tag = (g: SfRecord, yes: boolean): SfRecord => ({ "Gift Transaction Designation Name": g["Name"]!, "Is Implementable?": yes ? "1" : "0" });
const options: SfOptions = { today: "2026-11-30", from: "2026-01-01", benefitAs: {}, sameDonors: [], includeWebsite: false };
const run = (gifts: SfRecord[], tags: SfRecord[], benefitAs: Record<string, string> = {}) => adaptSalesforce({ gifts, tags, problems: [] }, [], { ...options, benefitAs });

// --- Examples ---
describe("a line with its own tag", () => {
  it("follows the tag, whatever its benefit says elsewhere", () => {
    const [a, b] = [gift("Small Pump"), gift("Small Pump")];
    const r = run([a!, b!], [tag(a!, true), tag(b!, false)]);
    expect([r.rows.length, r.leftOut.notImplementable]).toEqual([1, 1]);
  });
});

describe("a newer line the designations file does not have", () => {
  it("takes what the tagged lines of its benefit say", () => {
    const [old, fresh, other, otherFresh] = [gift("Small Pump"), gift("Small Pump"), gift("General Aid"), gift("General Aid")];
    const r = run([old!, fresh!, other!, otherFresh!], [tag(old!, true), tag(other!, false)]);
    expect(r.rows.map((x) => x["line_id"])).toEqual([`SF-${old!["Name"]}`, `SF-${fresh!["Name"]}`]);
    expect(r.leftOut.notImplementable).toBe(2);
  });
});

describe("a benefit nobody has answered for", () => {
  const lines = [gift("Brand New Benefit"), gift("Brand New Benefit")];
  it("is held and asked about, and Load waits for the answer", () => {
    const r = run(lines, []);
    expect([r.rows.length, r.leftOut.unknownBenefit, r.unchosen]).toEqual([0, 2, 1]);
    expect(r.benefits[0]).toMatchObject({ benefit: "Brand New Benefit", ask: true, waiting: 2, chosen: "" });
    expect(r.held.every((h) => h.reason === "unknownBenefit")).toBe(true);
  });
  it("loads once a person says what it becomes", () => {
    expect(run(lines, [], { "Brand New Benefit": "new" }).rows).toHaveLength(2);
  });
  it("is left out, counted, once a person says it is not for Amal Platform", () => {
    const r = run(lines, [], { "Brand New Benefit": SKIP });
    expect([r.rows.length, r.leftOut.notImplementable, r.unchosen]).toEqual([0, 2, 0]);
  });
});

describe("uploading the gift lines file on its own", () => {
  it("is accepted: the designations file is optional", () => {
    expect(recogniseFiles([[gift("Small Pump")]]).problems).toEqual([]);
  });
  it("uses the saved answers, so nothing has to be asked twice", () => {
    const r = run([gift("Small Pump"), gift("General Aid")], [], { "Small Pump": "new", "General Aid": SKIP });
    expect([r.rows.length, r.leftOut.notImplementable, r.leftOut.unknownBenefit]).toEqual([1, 1, 0]);
  });
});

/**
 * adapter.test.ts
 *
 * What it does: shows the Salesforce preset's rules with invented data (DECISIONS 386). Tests double as examples.
 * Who calls it: vitest. Depends on: this module and the feed reader.
 */
import { describe, expect, it } from "vitest";
import { MWF_CRM_CONFIG, readFeed } from "../01c-crm-connector/feed";
import { planWorkOrders, type WorkOrder } from "../01c-crm-connector/work-orders";
import { auditFeed } from "../01f-batch-audit/audit";
import { adaptSalesforce, type SfOptions } from "./adapter";
import { GIFT_COLUMNS, recogniseFiles, type SfRecord } from "./files";
import { removableLines } from "./undo";

let n = 0;
const gift = (over: Partial<Record<(typeof GIFT_COLUMNS)[number], string>> = {}): SfRecord => ({
  Name: `GTD-${++n}`, "Legacy Donor Name": "100001 - Ms Sample Person", "Legacy Reference No.": `R-${n}`, "Donation Date": "05/10/2026", Status: "Paid", "Converted Original Amount": "30.00",
  "Payment Method": "Cash", Channel: "Centre", "Outcome Activity: Name": "Orphan Sponsorship Where Most Needed", "Outcome Activity: Benefit: Benefit Name": "Orphan Sponsorship",
  Intention: "Sadaqah", "Website Order Id": "-", "Gift Commitment: Name": "-", Quantity: "1.00", ...over,
});
const tags = (lines: SfRecord[], no: string[] = []): SfRecord[] => lines.map((g) => ({ "Gift Transaction Designation Name": g["Name"]!, "Is Implementable?": no.includes(g["Name"]!) ? "0" : "1" }));
const options: SfOptions = { today: "2026-11-30", from: "2026-01-01", benefitAs: {}, sameDonors: [], includeWebsite: false };
const crm = (over: Partial<WorkOrder> = {}): WorkOrder => ({
  key: "900", lineId: "900", transactionRef: "REF-1", orderNo: "5001", paidDate: "2026-10-05", supporterId: "C7", supporterName: "Sample Person", group: "", itemId: "ORP", itemName: "Orphan Sponsorship Monthly",
  amount: 30, quantity: 1, intention: "", subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "default", status: "ready", ...over,
});
const run = (lines: SfRecord[], existing: WorkOrder[] = [], o: Partial<SfOptions> = {}, no: string[] = []) => adaptSalesforce({ gifts: lines, tags: tags(lines, no), problems: [] }, existing, { ...options, ...o });

describe("recognising the files", () => {
  it("knows each file by its headings, in either order", () => {
    const lines = [gift()];
    const f = recogniseFiles([tags(lines), lines]);
    expect(f.problems).toEqual([]);
    expect([f.gifts.length, f.tags.length]).toEqual([1, 1]);
  });
  it("refuses a gift file with a column missing, naming it", () => {
    const { "Website Order Id": _gone, ...short } = gift();
    expect(recogniseFiles([[short], tags([gift()])]).problems[0]).toContain("Website Order Id");
  });
});

describe("what is loaded", () => {
  it("counts every line once, so the counts add up", () => {
    const lines = [gift(), gift({ Status: "Unpaid" }), gift({ "Donation Date": "12/11/2030" }), gift({ "Donation Date": "05/10/2025" }), gift({ "Legacy Donor Name": "Someone" }), gift({ Quantity: "0.40" }), gift({ Quantity: "30" }), gift()];
    const r = run(lines, [], {}, [lines[7]!["Name"]!]);
    expect(r.rows).toHaveLength(1);
    expect(r.leftOut).toMatchObject({ notPaid: 1, futureDate: 1, beforeFrom: 1, noDonor: 1, badQuantity: 2, notImplementable: 1 });
    expect(r.rows.length + Object.values(r.leftOut).reduce((a, b) => a + b, 0)).toBe(r.read);
  });
  it("is read by the feed as paid gifts that need feedback", () => {
    const feed = readFeed(run([gift({ Quantity: "2.00", "Converted Original Amount": "60.00" })]).rows, MWF_CRM_CONFIG);
    expect(feed.issues).toEqual([]);
    expect(feed.lines[0]).toMatchObject({ needsFeedback: true, quantity: 2, amount: 30, lineTotal: 60, source: "salesforce", supporterId: "SF-100001", supporterName: "Ms Sample Person" });
  });
});

describe("the same gift, donor and benefit", () => {
  it("leaves out a gift the CRM files already brought, and gives that donor their CRM number everywhere", () => {
    const r = run([gift({ "Website Order Id": "5001", Channel: "Website" }), gift({ "Donation Date": "06/11/2026" })], [crm()]);
    expect(r.leftOut.fromCrm).toBe(1);
    expect(r.rows[0]).toMatchObject({ supporter_id: "C7", supporter_name: "Sample Person", item_id: "ORP", item_name: "Orphan Sponsorship Monthly" });
  });
  it("needs the date to agree as well as the order number", () => {
    const r = run([gift({ "Website Order Id": "5001", Channel: "Website", "Donation Date": "01/03/2026" })], [crm()]);
    expect(r.leftOut).toMatchObject({ fromCrm: 0, websiteNotInCrm: 1 });
    expect(run([gift({ "Website Order Id": "5001", Channel: "Website", "Donation Date": "01/03/2026" })], [crm()], { includeWebsite: true }).rows).toHaveLength(1);
  });
  it("only suggests a donor with the same name until a person confirms", () => {
    const line = gift({ "Legacy Donor Name": "100009 - Mr Sample Person", "Donation Date": "06/11/2026" });
    const before = run([line], [crm()]);
    expect(before.likelySame).toEqual([{ donorNo: "100009", name: "Mr Sample Person", crmId: "C7", crmName: "Sample Person" }]);
    expect(before.rows[0]!["supporter_id"]).toBe("SF-100009");
    expect(run([line], [crm()], { sameDonors: ["100009"] }).rows[0]!["supporter_id"]).toBe("C7");
  });
  it("lets a person keep a benefit separate from the CRM item", () => {
    expect(run([gift()], [crm()], { benefitAs: { "Orphan Sponsorship": "new" } }).rows[0]!["item_id"]).toBe("SF-orphan-sponsorship");
  });
});

describe("the whole CRM catalogue", () => {
  const catalogue = [{ id: "ORP", name: "Orphan Sponsorship Monthly" }, { id: "MPU", name: "Medium Pump" }, { id: "SOL", name: "Solar Well" }];
  const pump = (benefit: string) => gift({ "Outcome Activity: Benefit: Benefit Name": benefit });
  it("matches an item that has no gifts and no feedback trigger", () => {
    const r = run([pump("Medium Pump")], [crm()], { catalogue });
    expect(r.rows[0]).toMatchObject({ item_id: "MPU", item_name: "Medium Pump" });
    expect(r.items.map((i) => i.id).sort()).toEqual(["MPU", "ORP", "SOL"]);
  });
  it("waits for a person rather than making an item the CRM does not have, unless asked", () => {
    expect(run([pump("Solar Tube Well")], [], { catalogue })).toMatchObject({ unchosen: 1 });
    expect(run([pump("Solar Tube Well")], [], { catalogue, benefitAs: { "Solar Tube Well": "SOL" } }).rows[0]!["item_id"]).toBe("SOL");
    expect(run([pump("Solar Tube Well")], [], { catalogue, benefitAs: { "Solar Tube Well": "new" } })).toMatchObject({ unchosen: 0 });
  });
});

describe("probably the same gift, without an order number", () => {
  const web = (over: Parameters<typeof gift>[0] = {}) => gift({ Channel: "Website", "Payment Method": "PayPal", ...over });
  it("holds it for the same donor or the same name, with the same item, price and a near date", () => {
    expect(run([web()], [crm()]).leftOut.looksFromCrm).toBe(1); // same name, different donor numbers
    expect(run([web({ "Website Order Id": "5001", "Donation Date": "01/03/2026" }), web()], [crm()], { includeWebsite: true }).leftOut.looksFromCrm).toBe(1);
    expect(run([web()], [crm()], { includeLookalikes: true }).rows).toHaveLength(1);
  });
  it("pairs each CRM gift once, and not at all when the item, price, date or name differ", () => {
    expect(run([web(), web()], [crm()]).rows).toHaveLength(1);
    expect(run([web({ "Converted Original Amount": "25.00" })], [crm()]).rows).toHaveLength(1);
    expect(run([web({ "Donation Date": "20/10/2026" })], [crm()]).rows).toHaveLength(1);
    expect(run([web({ "Legacy Donor Name": "100003 - Mr Somebody Else" })], [crm()]).rows).toHaveLength(1);
    expect(run([web()], [crm({ itemId: "SPU", itemName: "Small Pump" })]).rows).toHaveLength(1);
  });
});

describe("recurring sponsorships", () => {
  const dd = (date: string, over: Parameters<typeof gift>[0] = {}) => gift({ "Donation Date": date, "Payment Method": "Direct Debit", Channel: "Recurring Schedule", ...over });
  it("makes one plan from the monthly payments, numbered in order", () => {
    const r = run([dd("01/11/2026"), dd("01/09/2026"), dd("01/10/2026")]);
    expect(new Set(r.rows.map((x) => x["subscription_id"])).size).toBe(1);
    expect(r.rows.map((x) => [x["paid_at"], x["instalment_number"]]).sort()).toEqual([["2026-09-01", "1"], ["2026-10-01", "2"], ["2026-11-01", "3"]]);
    expect(r.rows[0]).toMatchObject({ plan_status: "active", plan_next_due: "2026-12-01", plan_paid: "3" });
  });
  it("makes two plans when two are paid the same day, and stops one with no recent payment", () => {
    const r = run([dd("01/11/2026"), dd("01/11/2026"), dd("01/03/2026", { "Legacy Donor Name": "100002 - Mr Other" })]);
    expect(r.plans).toEqual({ active: 2, stopped: 1 });
  });
  it("never joins an anonymous donor's payments", () => {
    expect(run([dd("01/11/2026", { "Legacy Donor Name": "000001 - Anonymous" })]).rows[0]!["subscription_id"]).toBe("");
  });
});

describe("monthly sponsorship payments not marked as recurring", () => {
  const bank = (date: string, over: Parameters<typeof gift>[0] = {}) => gift({ "Donation Date": date, "Payment Method": "Bank Deposit", Channel: "Bank", ...over });
  it("are one plan when the same amount is paid about a month apart, and two plans for two a day", () => {
    const r = run([bank("05/09/2026"), bank("05/10/2026"), bank("05/11/2026"), bank("05/09/2026"), bank("05/10/2026")]);
    expect(r.plans.active + r.plans.stopped).toBe(2);
    expect(r.rows.every((x) => x["subscription_id"] !== "")).toBe(true);
  });
  it("leaves a single payment as a one-off, and never joins pumps", () => {
    expect(run([bank("05/09/2026")]).rows[0]!["subscription_id"]).toBe("");
    const pumps = [bank("05/09/2026", { "Outcome Activity: Benefit: Benefit Name": "Small Pump" }), bank("05/10/2026", { "Outcome Activity: Benefit: Benefit Name": "Small Pump" })];
    expect(run(pumps).rows.map((x) => x["subscription_id"])).toEqual(["", ""]);
  });
  it("holds a stray payment of a donor with a plan, and one worth three months or more", () => {
    const stray = run([bank("05/09/2026"), bank("05/10/2026"), bank("15/10/2026", { "Converted Original Amount": "12.00" })]);
    expect(stray.leftOut.mayBelongToPlan).toBe(1);
    const lump = run([bank("05/09/2026", { "Legacy Donor Name": "100005 - Mr Lump", "Converted Original Amount": "180.00" }), bank("05/09/2026", { "Legacy Donor Name": "100006 - Ms Usual" }), bank("07/09/2026", { "Legacy Donor Name": "100007 - Ms Other" })]);
    expect(lump.leftOut.severalMonths).toBe(1);
    expect(run([bank("05/09/2026"), bank("05/10/2026"), bank("15/10/2026", { "Converted Original Amount": "12.00" })], [], { includeUnsure: true }).rows).toHaveLength(3);
  });
});

describe("uploading beside the CRM files", () => {
  const options2 = { categoryByItem: {}, usesFrameworks: false, feedIsComplete: true };
  it("adds nothing twice, and neither source calls the other's gifts missing", () => {
    const lines = readFeed(run([gift({ "Donation Date": "06/11/2026" })], [crm()]).rows, MWF_CRM_CONFIG).lines;
    const first = planWorkOrders(lines, [crm()], options2);
    expect(first.created).toHaveLength(1);
    expect(first.review).toEqual([]);
    expect(auditFeed(lines, [crm()], { complete: true }).counts.removed).toBe(0);
    expect(planWorkOrders(lines, [crm(), ...first.created], options2).created).toEqual([]);
    const crmFeed = readFeed([{ line_id: "901", transaction_ref: "x", status: "paid", paid_at: "2026-10-05", item_id: "ORP", item_feedback: "2" }], MWF_CRM_CONFIG).lines;
    expect(planWorkOrders(crmFeed, first.created, options2).review).toEqual([]);
  });
  it("fills in the CRM order number on a gift saved before it was kept", () => {
    const old = crm({ orderNo: undefined });
    const again = readFeed([{ line_id: "900", order_no: "5001", transaction_ref: "REF-1", status: "paid", paid_at: "2026-10-05", supporter_id: "C7", item_id: "ORP", item_feedback: "2", amount: "30", quantity: "1" }], MWF_CRM_CONFIG).lines;
    expect(planWorkOrders(again, [old], options2).updated[0]).toMatchObject({ orderNo: "5001" });
  });
});

describe("taking an upload out", () => {
  it("removes only its own lines, and keeps any that work has started on", () => {
    const mine = (key: string, sub = "") => crm({ key, source: "salesforce", subscriptionId: sub });
    expect(removableLines([crm(), mine("SF-1"), mine("SF-2", "p"), mine("SF-3", "p"), mine("SF-4")], new Set(["sub:p", "SF-4"]))).toEqual({ remove: ["SF-1"], kept: 3 });
  });
});

describe("a monthly payment recorded as parts on one day (DECISIONS 392)", () => {
  const pump = (day: string, amount: string, ref: string, over: Partial<Record<(typeof GIFT_COLUMNS)[number], string>> = {}): SfRecord => gift({ "Donation Date": day, "Converted Original Amount": amount, "Legacy Reference No.": ref, "Payment Method": "Direct Debit", Channel: "Recurring Schedule", "Outcome Activity: Name": "Small Pump Where Most Needed", "Outcome Activity: Benefit: Benefit Name": "Small Pump", ...over });
  it("is one payment of the plan that follows", () => {
    const r = run([pump("15/01/2026", "20.00", "P-1"), pump("15/01/2026", "30.00", "P-1A"), pump("15/02/2026", "50.00", "P-2"), pump("15/03/2026", "50.00", "P-3")]); // references that name no Direct Debit, so the pattern rule joins them
    expect(r.rows.map((x) => [x["paid_at"], x["line_total"], x["instalment_number"]])).toEqual([["2026-01-15", "50", "1"], ["2026-02-15", "50", "2"], ["2026-03-15", "50", "3"]]);
    expect(new Set(r.rows.map((x) => x["subscription_id"])).size).toBe(1);
    expect(r.rows[0]!["transaction_ref"]).toBe("P-1 + P-1A");
    expect(r.leftOut.joinedPart).toBe(1);
    expect(r.rows.length + Object.values(r.leftOut).reduce((a, b) => a + b, 0)).toBe(r.read);
  });
  it("is left alone when a part's amount is paid on another day too, when the parts are equal, or when nothing matches the sum", () => {
    const own = run([pump("15/01/2026", "20.00", "A"), pump("15/01/2026", "30.00", "B"), pump("15/02/2026", "20.00", "C"), pump("15/02/2026", "50.00", "D")]);
    const equal = run([pump("15/01/2026", "25.00", "A"), pump("15/01/2026", "25.00", "B"), pump("15/02/2026", "50.00", "C")]);
    const none = run([pump("15/01/2026", "20.00", "A"), pump("15/01/2026", "30.00", "B"), pump("15/02/2026", "45.00", "C")]);
    for (const r of [own, equal, none]) expect(r.leftOut.joinedPart).toBe(0);
  });
});


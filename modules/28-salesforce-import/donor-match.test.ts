/**
 * donor-match.test.ts
 *
 * What it does: examples of finding and joining the same donor (DECISIONS 403), with invented people only.
 * Who calls it: npm test. Depends on: donor-match.ts and donor-join.ts.
 */

import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { compare, crmContacts, crmDonorNames, phoneKey, sfContacts } from "./donor-contacts.js";
import { answerDonors, autoJoin, joinDonors, mergeMatches } from "./donor-join.js";
import { dayOf, findDonorMatches, isClear, nameMatch } from "./donor-match.js";

const sf = (donor: string, order: string, date = "05/03/2026") => ({ "Legacy Donor Name": donor, "Website Order Id": order, "Donation Date": date });
const crm = (order: string, id: string, first: string, last: string, date = "05/03/2026", site = "UK") => ({ "Order No": order, "Donor ID": id, "Payment Date": date, "First Name (Billing)": first, "Last Name (Billing)": last, Site: site });
const old = (order: string, id: string, date = "05/03/2025 10:00", site = "UK") => ({ "Source order no": order, "CRM donor ID": id, "Paid date": date, Site: site });
const find = (rows: ReturnType<typeof sf>[], lines: ReturnType<typeof crm>[], oldSite: ReturnType<typeof old>[], ...wanted: string[]) => findDonorMatches({ sf: rows, crmLines: lines, oldSite, wanted: new Set(wanted), days: 7 });

describe("finding the same donor", () => {
  it("is clear with a shared order number and the same name", () => {
    const [m] = find([sf("100001 - Mr Test Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "100001");
    expect(m).toMatchObject({ crmId: "7", orders: 1, name: "same", others: 0 });
    expect(isClear(m!)).toBe(true);
  });

  it("is not clear when only part of the name agrees, or the name is different", () => {
    const [part] = find([sf("100001 - Mrs Other Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "100001");
    expect(part!.name).toBe("part");
    expect(isClear(part!)).toBe(false);
    expect(nameMatch("Sample Giver", ["Test Person"])).toBe("different");
  });

  it("uses an old site order, and ignores the same number far away in time or on another site", () => {
    expect(find([sf("100001 - Test Person", "4001", "06/03/2025")], [], [old("4001", "7")], "100001")[0]).toMatchObject({ crmId: "7", oldOrders: 1, name: "unknown" });
    expect(find([sf("100001 - Test Person", "4001", "06/09/2025")], [], [old("4001", "7")], "100001")).toEqual([]);
    expect(find([sf("US0001 - Test Person", "500001")], [crm("500001", "7", "Sample", "Giver")], [], "US0001")).toEqual([]);
  });

  it("reads USA dates month first", () => {
    expect(dayOf("03/05/2026", true)).toBe("2026-03-05");
    expect(find([sf("US0001 - Test Person", "500001")], [crm("500001", "7", "Test", "Person", "03/05/2026", "USA")], [], "US0001")).toHaveLength(1);
  });

  it("suggests a unique name without an order, never Anonymous", () => {
    const [m] = find([sf("100001 - Test Person", "")], [crm("500009", "7", "Test", "Person")], [], "100001");
    expect(m).toMatchObject({ crmId: "7", orders: 0 });
    expect(isClear(m!)).toBe(false);
    expect(find([sf("100002 - Anonymous", "")], [crm("500009", "8", "Anonymous", "")], [], "100002")).toEqual([]);
  });

  it("looks only for the donors asked about", () => {
    expect(find([sf("100001 - Test Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "999999")).toEqual([]);
  });
});

describe("answering", () => {
  const match = find([sf("100001 - Mr Test Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "100001")[0]!;
  const gift = (key: string, supporterId: string, source?: string) => ({ key, supporterId, supporterName: "Mr Test Person", ...(source ? { source } : {}) }) as WorkOrder;
  const orders = [gift("a", "SF-100001", "salesforce"), gift("b", "7")];

  it("moves only the Salesforce gifts, and undo puts them back", () => {
    const yes = answerDonors([match], orders, [["100001", "7"]], "same", "2026-12-01T10:00:00Z");
    expect(yes.changed).toEqual([{ key: "a", supporterId: "7", supporterName: "Test Person", source: "salesforce", sfDonor: "100001" }]);
    const after = [yes.changed[0]!, orders[1]!];
    const undone = answerDonors(yes.matches, after, [["100001", "7"]], "undo", "2026-12-01T11:00:00Z");
    expect(undone.changed).toEqual([orders[0]]);
    expect(undone.matches[0]!.answer).toBeUndefined();
  });

  it("remembers Different people and changes nothing", () => {
    const no = answerDonors([match], orders, [["100001", "7"]], "different", "2026-12-01T10:00:00Z");
    expect(no.changed).toEqual([]);
    expect(mergeMatches(no.matches, [match])).toEqual(no.matches);
  });

  it("changes nothing for a pair that was not shown, or already answered", () => {
    expect(answerDonors([match], orders, [["100001", "8"]], "same", "t").done).toBe(0);
    const yes = answerDonors([match], orders, [["100001", "7"]], "same", "t");
    expect(answerDonors(yes.matches, orders, [["100001", "7"]], "different", "t").done).toBe(0);
  });

  it("joins gifts that arrive later", () => {
    expect(joinDonors([gift("c", "SF-100001", "salesforce")], [{ ...match, answer: "same" }])).toHaveLength(1);
  });
});

describe("contact details (DECISIONS 405)", () => {
  const sfDetails = sfContacts([[{ "Gift Transaction: Donor: Legacy Donor Name": "100001 - Test Person", "Gift Transaction: Donor: Email": "Test@Example.org", "Gift Transaction: Donor: Phone": "07700 900123" }], [{ "Legacy Donor Name": "100001 - Test Person", "Billing Address": "1 Sample Road, Town, AB1 2CD" }]]);
  const crmDetails = crmContacts([[{ "Donor ID": "7", Email: "test@example.org", Mobile: "+44 7700 900123", Postcode: "ab12cd" }]]);
  const run = (lines: ReturnType<typeof crm>[]) => findDonorMatches({ sf: [sf("100001 - Test Person", "")], crmLines: lines, oldSite: [], wanted: new Set(["100001"]), days: 7, sfDetails, crmDetails });

  it("compares the same details written differently", () => {
    expect(phoneKey("0044 7700 900123")).toBe(phoneKey("07700900123"));
    expect(compare(sfDetails.get("100001"), crmDetails.get("7"))).toEqual({ email: "same", phone: "same", postcode: "same" });
  });

  it("makes name plus email a clear match without any order number, and keeps no detail", () => {
    const [m] = run([crm("500009", "7", "Test", "Person")]);
    expect(isClear(m!)).toBe(true);
    expect(JSON.stringify(m)).not.toMatch(/example\.org|900123|AB1/i);
  });

  it("still asks when the name differs although the email is the same", () => {
    const [m] = run([crm("500009", "7", "Another", "Member")]);
    expect(m).toMatchObject({ crmId: "7", email: "same", name: "different" });
    expect(isClear(m!)).toBe(false);
  });

  it("is not clear when everything compared disagrees", () => {
    expect(isClear({ donorNo: "1", sfName: "A B", crmId: "7", crmName: "A B", orders: 1, oldOrders: 0, name: "same", others: 0, email: "different", phone: "different" })).toBe(false);
  });

  it("joins clear matches by the rule, and never again once a person undid one", () => {
    const [m] = run([crm("500009", "7", "Test", "Person")]);
    const gifts = [{ key: "a", supporterId: "SF-100001", supporterName: "Test Person", source: "salesforce" }] as WorkOrder[];
    const auto = autoJoin([m!], gifts, "t");
    expect(auto.joined).toBe(1);
    expect(auto.matches[0]).toMatchObject({ answer: "same", by: "auto" });
    const undone = answerDonors(auto.matches, auto.changed, [["100001", "7"]], "undo", "t2");
    expect(autoJoin(mergeMatches(undone.matches, [m!]), gifts, "t3").joined).toBe(0);
  });
});

describe("donors known only to the old website (DECISIONS 407)", () => {
  const oldFile = [{ "CRM donor ID": "9", "CRM donor": "", "Donor name (as given)": "Test Person", "Email (as given)": "test@example.org", "Postcode (as given)": "AB1 2CD", "Source order no": "4001", Site: "UK", "Paid date": "05/03/2025" }];
  it("names them and compares their email and postcode, and the Donors export wins for a donor in both", () => {
    expect(crmDonorNames([oldFile]).get("9")).toBe("Test Person");
    expect(crmContacts([oldFile]).get("9")?.emails.has("test@example.org")).toBe(true);
    expect(crmDonorNames([oldFile, [{ "Donor ID": "9", "Donor name": "Current Name", Email: "x@example.org" }]]).get("9")).toBe("Current Name");
  });
});

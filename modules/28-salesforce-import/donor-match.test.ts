/**
 * donor-match.test.ts
 *
 * What it does: examples of finding and joining the same donor (DECISIONS 403), with invented people only.
 * Who calls it: npm test. Depends on: donor-match.ts and donor-join.ts.
 */

import { describe, expect, it } from "vitest";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import { answerDonors, joinDonors, mergeMatches } from "./donor-join.js";
import { dayOf, findDonorMatches, isStrong, nameMatch } from "./donor-match.js";

const sf = (donor: string, order: string, date = "05/03/2026") => ({ "Legacy Donor Name": donor, "Website Order Id": order, "Donation Date": date });
const crm = (order: string, id: string, first: string, last: string, date = "05/03/2026", site = "UK") => ({ "Order No": order, "Donor ID": id, "Payment Date": date, "First Name (Billing)": first, "Last Name (Billing)": last, Site: site });
const old = (order: string, id: string, date = "05/03/2025 10:00", site = "UK") => ({ "Source order no": order, "CRM donor ID": id, "Paid date": date, Site: site });
const find = (rows: ReturnType<typeof sf>[], lines: ReturnType<typeof crm>[], oldSite: ReturnType<typeof old>[], ...wanted: string[]) => findDonorMatches({ sf: rows, crmLines: lines, oldSite, wanted: new Set(wanted), days: 7 });

describe("finding the same donor", () => {
  it("is strong with a shared order number and the same name", () => {
    const [m] = find([sf("100001 - Mr Test Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "100001");
    expect(m).toMatchObject({ crmId: "7", orders: 1, name: "same", others: 0 });
    expect(isStrong(m!)).toBe(true);
  });

  it("is not strong when only part of the name agrees, or the name is different", () => {
    const [part] = find([sf("100001 - Mrs Other Person", "500001")], [crm("500001", "7", "Test", "Person")], [], "100001");
    expect(part!.name).toBe("part");
    expect(isStrong(part!)).toBe(false);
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
    expect(isStrong(m!)).toBe(false);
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

/**
 * gaps-by-source.test.ts
 *
 * What it does: checks that instalments are only called missing within one system's own numbering (DECISIONS 397, 484). A plan whose payments came
 * through Salesforce (numbered 1 to 8 there) and then the CRM (numbered 27 onwards there) has no missing instalment. Invented data only.
 * Who calls it: npm test. Depends on: commitments.ts.
 */

import { describe, expect, it } from "vitest";
import { buildCommitments } from "./commitments.js";

const pay = (key: string, paid: string, n: number, over: Record<string, unknown> = {}) => ({ key, subscriptionId: "P1", paidDate: paid, instalmentNumber: String(n), instalmentCount: "", supporterId: "D1", supporterName: "Sample Supporter", itemId: "ORP", itemName: "Orphan Sponsorship", amount: 35, quantity: 1, status: "ready", ...over }) as never;

describe("missing instalments across systems", () => {
  it("finds none when each system's own run has no hole", () => {
    const orders = [
      ...[1, 2, 3, 4].map((n) => pay(`S${n}`, `2026-0${n}-02`, n, { source: "salesforce" })),
      ...[5, 6, 7, 8].map((n) => pay(`S${n}`, `2026-0${n}-02`, n, { source: "salesforce", crmSubscriptionId: "SF-OTHER" })),
      pay("C27", "2026-09-04", 27, { crmSubscriptionId: "146" }), pay("C28", "2026-11-02", 28, { crmSubscriptionId: "146" }),
      pay("C29", "2026-12-02", 29), // an older row saved before the plan ID was kept: still not compared with the Salesforce numbers
    ];
    const c = buildCommitments(orders).commitments[0]!;
    expect(c.paid).toBe(11);
    expect(c.gaps).toEqual([]);
  });
  it("still finds a real hole inside one system's run", () => {
    const c = buildCommitments([pay("A", "2026-01-02", 1), pay("B", "2026-02-02", 2), pay("C", "2026-05-02", 5)]).commitments[0]!;
    expect(c.gaps).toEqual([3, 4]);
  });
});

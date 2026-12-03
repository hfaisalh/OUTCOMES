/**
 * costs.test.ts
 *
 * What it does: tests the "See partner costs and rates" privilege (DECISIONS 457): who may see them, what is left out of a reply, how the saved rates are kept when a person who cannot see them saves a partner, and how older roles keep what they held. Invented partners and rates.
 * Who calls it: vitest. Depends on: costs.ts, areas.ts, role-sets.ts, actions.ts and starters.ts.
 */
import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { applyPrivilegeAction } from "./actions";
import { areaPerm } from "./areas";
import { canSeeCosts, keepCosts, SEE_COSTS, withoutCosts } from "./costs";
import { adminOnly, permsFor, roleSetsOf } from "./role-sets";
import { STARTERS } from "./starters";

const partnersView = areaPerm("partners", "view");
const hidden = [P.access, partnersView], shown = [P.access, partnersView, SEE_COSTS];
const body = () => ({
  agreements: { records: [{ id: "AGR-0001", rates: [{ itemId: "I1", rate: 120 }] }], counter: 1 },
  partnerCosts: [{ id: "c1", amount: 50 }],
  projects: [{ id: "p1", name: "Alpha Trust", benefitTerms: { I1: { capacity: 20, costPerUnit: 120, currency: "GBP", inclusive: true, note: "wet season only" } } }, { id: "p2", name: "Beta Trust" }],
  giftProjects: [{ id: "g1" }],
});

describe("who may see partner costs and rates", () => {
  it("is a person holding the privilege, and any older sign-in that carries no areas (the CRM, the automatic work)", () => {
    expect([canSeeCosts(shown), canSeeCosts(hidden), canSeeCosts([P.access, P.viewWorkOrders, P.mapFrameworks])]).toEqual([true, false, true]);
  });
  it("is every standard role that sees partners, as before, and only two of the starting points", () => {
    for (const role of ["admin", "manager", "gifts", "agent"]) expect(permsFor("organisation", role)).toContain(SEE_COSTS);
    expect(permsFor("organisation", "viewer")).not.toContain(SEE_COSTS);
    expect(STARTERS.filter((s) => s.privileges.includes(SEE_COSTS)).map((s) => s.id)).toEqual(["programmes", "finance"]);
  });
});

describe("what is sent to a person who may not see them", () => {
  it("leaves out the agreements, what partners spent, and the money parts of a partner's terms, and keeps capacity and notes", () => {
    const out = withoutCosts(body(), hidden);
    expect(out.agreements).toEqual({ records: [], counter: 1 });
    expect(out.partnerCosts).toEqual([]);
    expect(out.projects[0]).toEqual({ id: "p1", name: "Alpha Trust", benefitTerms: { I1: { capacity: 20, note: "wet season only" } } });
    expect(out.giftProjects).toEqual([{ id: "g1" }]);
    expect(JSON.stringify(out)).not.toMatch(/120|GBP|"amount"/);
  });
  it("changes nothing for a person who may", () => {
    expect(withoutCosts(body(), shown)).toEqual(body());
  });
});

describe("keeping the saved rates when such a person saves a partner", () => {
  type Partner = { id: string; name: string; benefitTerms?: Record<string, Record<string, unknown>> };
  const saved: Partner[] = [{ id: "p1", name: "Alpha Trust", benefitTerms: { I1: { capacity: 20, costPerUnit: 120, currency: "GBP", inclusive: true }, I2: { costPerUnit: 950, currency: "GBP" } } }];
  it("takes their capacity, note and name, and puts every rate back as it was", () => {
    const sent: Partner[] = [{ id: "p1", name: "Alpha Trust (renamed)", benefitTerms: { I1: { capacity: 35, note: "more room" } } }];
    expect(keepCosts(saved, sent)).toEqual([{ id: "p1", name: "Alpha Trust (renamed)", benefitTerms: { I1: { capacity: 35, note: "more room", costPerUnit: 120, currency: "GBP", inclusive: true }, I2: { costPerUnit: 950, currency: "GBP" } } }]);
  });
  it("cannot be used to set a rate, and leaves a new partner as it was sent", () => {
    const sent: Partner[] = [{ id: "p1", name: "Alpha Trust", benefitTerms: { I1: { costPerUnit: 1, currency: "USD" } } }, { id: "p9", name: "New Trust", benefitTerms: { I1: { capacity: 5 } } }];
    const out = keepCosts(saved, sent);
    expect(out[0]?.benefitTerms?.["I1"]).toEqual({ costPerUnit: 120, currency: "GBP", inclusive: true });
    expect(out[1]).toEqual({ id: "p9", name: "New Trust", benefitTerms: { I1: { capacity: 5 } } });
  });
});

describe("a role saved before the privilege existed", () => {
  it("keeps sight of costs if it could view Partners and projects, and not otherwise", () => {
    const older = (ids: string[]) => roleSetsOf("organisation", { roles: { organisation: { agent: ids } }, areas: 8 }).find((r) => r.id === "agent")?.privileges ?? [];
    expect(older([partnersView])).toContain(SEE_COSTS);
    expect(older([areaPerm("gifts", "view")])).not.toContain(SEE_COSTS);
  });
  it("can then have it switched off, and that is kept", () => {
    const r = applyPrivilegeAction({ roles: { organisation: { agent: [partnersView] } }, areas: 8 }, { op: "set", type: "organisation", role: "agent", privilege: SEE_COSTS, on: false });
    if ("error" in r) throw new Error(r.error);
    expect(r.value.areas).toBe(9);
    expect(roleSetsOf("organisation", r.value).find((x) => x.id === "agent")?.privileges).toEqual([partnersView]);
  });
  it("is offered on a new organisation's own roles like any other switch", () => {
    const r = applyPrivilegeAction(adminOnly(), { op: "add", type: "organisation", name: "Safeguarding lead", start: "safeguarding" }, { mark: "o" });
    if ("error" in r) throw new Error(r.error);
    expect(roleSetsOf("organisation", r.value).find((x) => x.id === "o-safeguarding-lead")?.privileges).not.toContain(SEE_COSTS);
  });
});

/**
 * proposals-handler.test.ts
 *
 * What it does: checks Proposals through the real /api/outcomes endpoint (DECISIONS 414): staff build and approve a proposal, a payment releases work orders into the store routed like an import, a partner sees only its own price requests and answers one, and a member of staff without the manager permission cannot release by hand.
 * Who calls it: npm test. Depends on: handlers.ts, the memory store and the session token. Invented organisations and people only.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { SESSION_COOKIE, signToken, type Claims } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000, now = NOW_MS / 1000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const cookie = (perms: string[], partner?: string): string => `${SESSION_COOKIE}=${signToken(SECRETS.session, { typ: "session", jti: `s${++n}`, sub: "sample", name: "Sample Person", org: "sample-org", perms, ...(partner ? { partner } : {}), iat: now, exp: now + 3600 } as Claims)}`;
const MANAGER = [P.access, P.viewWorkOrders, P.mapFrameworks, P.settings, P.approveRelease];
const post = (c: string, body: Record<string, unknown>): HttpRequest => ({ method: "POST", query: {}, headers: { cookie: c }, body });

async function ready(d: Deps): Promise<void> {
  // A workflow for pumps, so released pumps are routed like any gift.
  await d.store.putConfig("sample-org", { ...defaultConfig(), categories: [{ id: "cat-water", name: "Water", frameworkId: "fw-pump" }] as never, frameworks: [{ id: "fw-pump", name: "Pump" }] as never, itemMap: { PUMP: "cat-water" }, projects: [{ id: "PRT-B", name: "Sample Builders", aliases: [] }] as never });
  const staff = cookie(MANAGER);
  for (const body of [
    { action: "prp-funder-add", name: "Sample Foundation", currency: "GBP" },
    { action: "prp-cat-set", funderId: "FND-0001", itemId: "PUMP", itemName: "Small Pump", price: 150 },
    { action: "prp-create", name: "Water, Sindh", funderId: "FND-0001" },
    { action: "prp-line-add", id: "P-0001", itemId: "PUMP", qty: 10, kind: "once" },
    { action: "prp-tranche-add", id: "P-0001", label: "First payment", amount: 750, releases: [{ lineId: "L1", qty: 5 }] },
    { action: "prp-quote-ask", id: "P-0001", lineIds: ["L1"], partnerIds: ["PRT-B", "PRT-X"] },
    { action: "prp-send", id: "P-0001" },
    { action: "prp-decide", id: "P-0001", approve: true },
  ]) {
    const r = await handleOutcomes(post(staff, body), d);
    expect(r.status, `${body.action}: ${JSON.stringify(r.body)}`).toBe(200);
  }
}

describe("proposals through the server", () => {
  it("releases a paid tranche into work orders, routed to the item's workflow", async () => {
    const d = deps();
    await ready(d);
    const r = await handleOutcomes(post(cookie(MANAGER), { action: "prp-pay", id: "P-0001", date: "2027-02-03", amount: 750 }), d);
    expect((r.body as { released?: number }).released).toBe(1);
    const made = (await d.store.listWorkOrders("sample-org")).find((w) => w.key === "P-0001-L1-T1");
    expect(made).toMatchObject({ itemId: "PUMP", quantity: 5, status: "ready", categoryId: "cat-water", supporterName: "Sample Foundation", proposal: { id: "P-0001", line: "L1", release: "T1" } });
    expect(((await d.store.getConfig("sample-org"))?.proposals?.records[0] as { tranches: { releasedAt?: string }[] }).tranches[0]!.releasedAt).toBeDefined();
  });

  it("lets a partner see and answer only its own price requests, with no funder price", async () => {
    const d = deps();
    await ready(d);
    const mine = await handleOutcomes({ method: "GET", query: {}, headers: { cookie: cookie([P.access, "outcomes.partner"], "PRT-B") } }, d);
    const reqs = (mine.body as { priceRequests: { lineId: string; price?: number }[] }).priceRequests;
    expect(reqs).toEqual([expect.objectContaining({ proposalId: "P-0001", lineId: "L1", status: "requested", qty: 10 })]);
    expect(JSON.stringify(reqs)).not.toMatch(/Sample Foundation|150/);
    // Rule (DECISIONS 421): a partner's Viewer cannot answer; its Administrator can.
    expect((await handleOutcomes(post(cookie([P.access, "outcomes.partner"], "PRT-B"), { action: "prq-answer", id: "P-0001", lineId: "L1", price: 120 }), d)).status).toBe(403);
    const answered = await handleOutcomes(post(cookie([P.access, "outcomes.partner", "outcomes.partner_field", "outcomes.partner_manage", "outcomes.partner_users"], "PRT-B"), { action: "prq-answer", id: "P-0001", lineId: "L1", price: 120 }), d);
    expect(answered.status).toBe(200);
    expect((answered.body as { message: string }).message).toMatch(/not an order/);
  });

  it("keeps releasing by hand to a manager", async () => {
    const d = deps();
    await ready(d);
    const r = await handleOutcomes(post(cookie([P.access, P.viewWorkOrders, P.mapFrameworks, P.settings]), { action: "prp-release", id: "P-0001", trancheId: "T1" }), d);
    expect(r.status).toBe(400);
    expect((r.body as { error: string }).error).toMatch(/Only a manager/);
  });
});

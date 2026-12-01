/**
 * special-gifts.test.ts
 *
 * What it does: shows on the server, with invented data, two journeys (DECISIONS 383): a custom amount gift switched on for feedback going from units to outcome, and a sponsorship carrying on after the donor's plan ID changes.
 * Who calls it: vitest. Depends on: the handlers, the pick-up and the memory store.
 */
import { describe, expect, it } from "vitest";
import { rowsReader } from "../01c-crm-connector/reader";
import { addStarterWorkflows, assignToWorkflow, linkStarterTypes } from "../02-project-rules/workflows";
import { starterOutcomeTypes } from "../05-outcomes/outcome-types";
import { handleDemoLogin, handleExclude, handleOutcomes, handleTriage, type Deps, type HttpRequest } from "./handlers";
import { runPickup } from "./pickup";
import { defaultConfig, memoryStore, setupOf } from "./store";

const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const row = (line: string, over: Record<string, string>) => ({ line_id: line, transaction_ref: `R${line}`, status: "paid", is_deleted: "0", superseded_by: "", paid_at: "2026-11-01", supporter_id: "D1", supporter_name: "Sample Supporter A", group_name: "", channel: "pos", merchant: "m", payment_mode: "card", item_id: "CUS", item_name: "Small Pump", is_recurring: "0", instalment_count: "", item_feedback: "2", subscription_id: "", instalment_number: "", amount: "30", quantity: "1", intention: "", project_name: "", ...over });

async function world(extra: Record<string, unknown> = {}) {
  let now = Date.parse("2026-09-11T09:00:00Z");
  const d: Deps = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => now, newId: (() => { let n = 0; return () => `id${++n}`; })(), connector: () => null, storage: "memory", demoLogin: true };
  const base = { ...defaultConfig(), orgKind: "test" as const };
  const added = addStarterWorkflows([], starterOutcomeTypes());
  let setup = { ...setupOf(base), frameworks: added.frameworks };
  setup = assignToWorkflow(setup, "CUS", "water-pump").value;
  setup = assignToWorkflow(setup, "ORP", "orphan-sponsorship").value;
  await d.store.putConfig("demo", { ...base, categories: setup.categories, itemMap: setup.itemMap, itemFramework: setup.itemFramework, frameworks: setup.frameworks, outcomeTypes: linkStarterTypes(added.types, added.frameworks.map((f) => f.id)), usesFrameworks: true, projects: [{ id: "p1", name: "Partner", status: "active", ddStatus: "approved", aliases: [], levels: [], types: [] }], ...extra } as never);
  const cookie = async () => (await handleDemoLogin(req(), d)).headers?.["set-cookie"]?.split(";")[0] as string;
  const post = async (body: unknown) => handleOutcomes(req({ method: "POST", headers: { cookie: await cookie() }, body }), d);
  const feed = new Map<string, ReturnType<typeof row>>();
  const pickup = async (today: string, ...rows: ReturnType<typeof row>[]) => {
    now = Date.parse(`${today}T09:00:00Z`);
    for (const r of rows) feed.set(r.line_id, r);
    await runPickup("demo", { store: d.store, reader: rowsReader([...feed.values()]), reporter: { send: async () => undefined }, nowIso: `${today}T03:00:00Z`, complete: false });
  };
  return { d, post, pickup, cookie, config: async () => (await d.store.getConfig("demo"))! };
}

describe("a custom amount gift switched on for feedback", () => {
  it("goes from units to partner to outcome", async () => {
    const w = await world();
    await w.pickup("2026-11-30", row("1", { custom_amount: "1", amount: "750" }));
    expect((await w.post({ action: "asg-set", key: "1", partnerId: "p1" })).body).toEqual({ error: "This is a custom amount gift. Set its units in the gift window first." });
    const parts = await handleExclude(req({ method: "POST", headers: { cookie: await w.cookie() }, body: { keys: ["1"], action: "parts", parts: 1 } }), w.d);
    expect(parts.status).toBe(200);
    const set = await w.post({ action: "asg-set", key: "1", partnerId: "p1" });
    expect([set.status, (set.body as { error?: string }).error]).toEqual([200, undefined]);
    expect((await w.post({ action: "alc-run" })).status).toBe(200);
    expect((await w.config()).allocations!.records.map((p) => [p.key, p.kind])).toEqual([["1", "outcome"]]);
  });
});

describe("a sponsorship after the donor's plan ID changes", () => {
  const child = (id: string) => ({ id, kind: "person", name: `Sample Child ${id}`, status: "active", eligibility: "ready", partnerId: "p1", memberIds: [] });
  const setup = { itemUnits: { ORP: 1 }, giftProjects: [{ id: "g1", name: "Home", crmNames: ["Home"], partnerIds: ["p1"], itemIds: ["ORP"], clusters: [{ id: "c1", name: "House", label: "", parentId: "", place: "", status: "active" }] }], beneficiaries: { counters: {}, records: [child("B1"), child("B2")] }, enrolments: { counter: 2, records: ["B1", "B2"].map((id, i) => ({ id: `E${i + 1}`, beneficiaryId: id, giftProjectId: "g1", clusterId: "c1", itemId: "ORP", role: "", status: "active", since: "2026-01-01" })) } };
  const orphan = (line: string, sub: string, donor: string, paid: string, over: Record<string, string> = {}) => row(line, { item_id: "ORP", item_name: "Orphan Sponsorship Monthly", is_recurring: "1", subscription_id: sub, supporter_id: donor, supporter_name: `Sample Supporter ${donor}`, paid_at: paid, plan_status: "active", plan_next_due: "", project_name: "Home", ...over });
  const holds = async (w: Awaited<ReturnType<typeof world>>) => (await w.config()).allocations!.records.filter((p) => !p.to).map((p) => `${p.key} ${p.enrolmentId}`).sort();

  async function switched() {
    const w = await world(setup);
    await w.pickup("2026-09-11", orphan("1", "11", "Other", "2026-09-01", { plan_next_due: "2026-10-01" }), orphan("2", "22", "Ours", "2026-09-10", { plan_next_due: "2026-10-10" }));
    await w.post({ action: "asg-confirm" }); await w.post({ action: "alc-run" });
    expect(await holds(w)).toEqual(["sub:11 E1", "sub:22 E2"]);
    // Another donor stops, so an earlier place is free; then ours changes their Direct Debit.
    await w.pickup("2026-10-11", orphan("1", "11", "Other", "2026-09-01", { plan_status: "cancelled", plan_next_due: "2026-10-01" }), orphan("2", "22", "Ours", "2026-09-10", { plan_status: "cancelled", plan_next_due: "2026-10-10" }), orphan("3", "33", "Ours", "2026-10-11", { amount: "35", plan_next_due: "2026-11-11" }));
    await w.post({ action: "asg-confirm" }); await w.post({ action: "alc-run" });
    return w;
  }

  it("keeps the child and gives the new plan none until a person answers, and asks in Needs attention", async () => {
    const w = await switched();
    expect(await holds(w)).toEqual(["sub:22 E2"]);
    const items = ((await handleTriage(req({ headers: { cookie: await w.cookie() } }), w.d)).body as { items: { kind: string; continuation?: unknown }[] }).items;
    expect(items.filter((i) => i.kind === "continuation").map((i) => i.continuation)).toMatchObject([{ oldSub: "22", newSub: "33", oldAmount: 30, newAmount: 35 }]);
  });
  it("carries on with the same child on Yes, also at the next import", async () => {
    const w = await switched();
    expect((await w.post({ action: "plan-continuation", oldSub: "22", newSub: "33", same: true })).status).toBe(200);
    await w.pickup("2026-11-11", orphan("4", "33", "Ours", "2026-11-11", { amount: "35", plan_next_due: "2026-12-11" }));
    await w.post({ action: "asg-confirm" }); await w.post({ action: "alc-run" });
    expect(await holds(w)).toEqual(["sub:22 E2"]);
    expect((await w.d.store.listWorkOrders("demo")).filter((o) => o.supporterId === "Ours").map((o) => o.subscriptionId)).toEqual(["22", "22", "22"]);
  });
  it("treats it as a new gift on No, and frees the old child after the 7 days", async () => {
    const w = await switched();
    expect((await w.post({ action: "plan-continuation", oldSub: "22", newSub: "33", same: false })).status).toBe(200);
    await w.pickup("2026-10-20");
    await w.post({ action: "asg-confirm" }); await w.post({ action: "alc-run" });
    const now = await holds(w);
    expect(now.length).toBe(1);
    expect(now[0]!.startsWith("sub:33")).toBe(true);
  });
});

describe("a benefit chosen for one gift (DECISIONS 384)", () => {
  const needed = (line: string, over: Record<string, string> = {}) => row(line, { item_id: "MOST", item_name: "Where Needed Most", supporter_id: "D9", ...over });
  const pump = row("90", { item_id: "CUS", item_name: "Small Pump", supporter_id: "D2" });
  const orders = async (w: Awaited<ReturnType<typeof world>>) => new Map((await w.d.store.listWorkOrders("demo")).map((o) => [o.key, o]));

  it("applies to that gift alone, flows to an outcome, and can be taken back until then", async () => {
    const w = await world();
    await w.pickup("2026-11-30", pump, needed("1"), needed("2", { supporter_id: "D8" }));
    expect((await orders(w)).get("1")).toMatchObject({ status: "unrouted" });
    expect((await w.post({ action: "gift-benefit", key: "1", itemId: "CUS", units: 1 })).status).toBe(200);
    const after = await orders(w);
    expect(after.get("1")).toMatchObject({ status: "ready", itemId: "CUS", itemName: "Small Pump", partsFixed: 1, crmItem: { id: "MOST", name: "Where Needed Most" } });
    expect(after.get("2")).toMatchObject({ status: "unrouted", itemId: "MOST" });
    expect((await w.post({ action: "gift-benefit", key: "1", clear: true })).status).toBe(200);
    expect((await orders(w)).get("1")).toMatchObject({ status: "unrouted", itemId: "MOST" });
    await w.post({ action: "gift-benefit", key: "1", itemId: "CUS", units: 1 });
    expect((await w.post({ action: "asg-set", key: "1", partnerId: "p1" })).status).toBe(200);
    await w.post({ action: "alc-run" });
    expect((await w.config()).allocations!.records.map((p) => p.key)).toContain("1");
    expect((await w.post({ action: "gift-benefit", key: "1", clear: true })).status).toBe(400);
  });
  it("covers a whole recurring plan, including payments that arrive later", async () => {
    const w = await world();
    const month = (line: string, paid: string) => needed(line, { is_recurring: "1", subscription_id: "55", paid_at: paid, plan_status: "active" });
    await w.pickup("2026-10-01", pump, month("1", "2026-10-01"));
    await w.post({ action: "gift-benefit", key: "1", itemId: "CUS", units: 2 });
    await w.pickup("2026-11-01", month("2", "2026-11-01"));
    expect((await orders(w)).get("2")).toMatchObject({ status: "ready", itemId: "CUS", partsFixed: 2, crmItem: { id: "MOST", name: "Where Needed Most" } });
  });
  it("is not offered for an ordinary gift", async () => {
    const w = await world();
    await w.pickup("2026-11-30", pump);
    expect((await w.post({ action: "gift-benefit", key: "90", itemId: "CUS", units: 1 })).status).toBe(400);
  });
});


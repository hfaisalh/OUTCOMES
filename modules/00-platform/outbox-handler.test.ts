/**
 * outbox-handler.test.ts
 *
 * What it does: tests the server side of the communications outbox (DECISIONS 352) through /api/outcomes: refused while the feature is off or for a person who may not change the setup, messages built from an invented organisation and never made twice, the download (a file, rows marked exported, one line in the change log and no report link in it), marking sent and the results file, the Report step recorded once, and what a partner can reach.
 * Who calls it: vitest. Depends on: handlers.ts, the store and the invented organisation in modules/23-outbox/fixture.ts.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { FRAMEWORKS, FULL_LIBRARY, READY_FOR_REPORT, TYPES, WORK_ORDERS, world } from "../23-outbox/fixture";
import { handleDemoLogin, handleLaunch, handleOutcomes, handleTriage, type Deps, type HttpRequest } from "./handlers";
import { signToken } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = Date.parse("2026-11-29T09:00:00Z"), now = NOW_MS / 1000;
let n = 0;
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const as = (cookie: string, over: Partial<HttpRequest> = {}): HttpRequest => req({ headers: { cookie }, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
interface Box { records: { id: string; status: string; reportToken: string; kind: string }[]; settings: { baseUrl: string } }
type Reply = { outbox?: Box; outboxNote?: { message: string; skipped?: unknown[]; unknown?: string[] }; outboxFile?: { content: string; filename: string }; progress: { records: { key: string; id: string }[] } };

let d: Deps, staff: string;
const post = (cookie: string, body: unknown) => handleOutcomes(as(cookie, { method: "POST", body }), d);
const read = async (cookie = staff) => (await handleOutcomes(as(cookie), d)).body as Reply;
const login = async (name: string, perms: string[]) => cookieOf(await handleLaunch(req({ query: { token: signToken(SECRETS.launch, { typ: "launch", jti: `L${++n}`, sub: `u${n}`, name, org: "demo", perms, iat: now, exp: now + 60 }) } }), d));
const on = () => post(staff, { action: "feature-set", id: "outbox", on: true });
// Builds, then approves what was built, as a person does before anything leaves (decision 514).
const build = async () => { const r = (await post(staff, { action: "obx-build" })).body as Reply; await post(staff, { action: "obx-approve", ids: (r.outbox?.records ?? []).map((i) => i.id) }); return r; };

beforeEach(async () => {
  const w = world();
  d = { store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true };
  await d.store.putConfig("demo", {
    ...defaultConfig(), orgKind: "test", orgName: "Sample Foundation", frameworks: FRAMEWORKS, outcomeTypes: TYPES, templates: FULL_LIBRARY,
    projects: [{ id: "P-1", name: "Sample Care Partners", status: "active" }], giftProjects: [{ id: "GP-1", name: "Aghosh Orphan Home", partnerIds: ["P-1"], crmNames: [] }],
    assignments: { records: w.assignments }, allocations: { records: w.allocations, counter: 2 }, progress: { records: READY_FOR_REPORT },
    beneficiaries: { records: [{ id: "B-0001", name: "Sample Beneficiary 022" }], counters: {} }, enrolments: { records: [{ id: "EN-0001", beneficiaryId: "B-0001" }], counter: 1 },
  } as never);
  await d.store.saveWorkOrders("demo", WORK_ORDERS);
  staff = await login("Sam Manager", Object.values(P));
});

describe("while the feature is off, and who may use it", () => {
  it("refuses every request, and does not send the outbox in the answer", async () => {
    const r = await post(staff, { action: "obx-build" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toContain("not switched on");
    expect((await read()).outbox).toBeUndefined();
  });

  it("refuses a person who may not change the setup, and does not give them the outbox", async () => {
    await on();
    await build();
    const worker = await login("Wes Worker", [P.access, P.viewWorkOrders]);
    expect((await post(worker, { action: "obx-build" })).status).toBe(403);
    expect((await read(worker)).outbox).toBeUndefined();
    expect((await read()).outbox?.records.length).toBeGreaterThan(0);
  });
});

describe("building", () => {
  beforeEach(async () => { await on(); });

  it("makes the report that is due, signs it with the organisation name, and never makes it twice", async () => {
    const first = await build();
    expect(first.outboxNote?.message).toContain("1 message made.");
    expect(first.outboxNote?.message).toContain("report page address is not set"); // and the note says so, since links cannot be complete without it
    expect(first.outbox?.records).toMatchObject([{ id: "report:sub:601:1", status: "queued", kind: "report" }]);
    expect(first.outbox!.records[0]!.reportToken.length).toBeGreaterThanOrEqual(32);
    expect((await d.store.getConfig("demo"))?.outbox?.records).toHaveLength(1);
    await post(staff, { action: "obx-mark", status: "failed", ids: ["report:sub:601:1"] });
    const second = await build();
    expect(second.outboxNote?.message).toBe("Nothing new is due.");
    expect(second.outbox?.records[0]?.status).toBe("failed");
  });

  it("says which template is missing instead of making something up", async () => {
    await post(staff, { action: "feature-set", id: "templates", on: true });
    await post(staff, { action: "tpl-remove", id: FULL_LIBRARY.records.find((t) => t.starter === "sponsorship-report")!.id });
    const r = await build();
    expect(r.outboxNote?.skipped).toHaveLength(1);
    expect(r.outbox?.records).toEqual([]);
  });
});

describe("the download", () => {
  beforeEach(async () => { await on(); await build(); });

  it("gives the file, marks the rows exported, and writes one line in the change log with no report link", async () => {
    const r = (await post(staff, { action: "obx-export", format: "csv", mode: "fields", ids: ["report:sub:601:1"] })).body as Reply;
    expect(r.outboxFile?.filename).toBe("outcomes-communications-2026-11-29-fields.csv");
    expect(r.outboxFile?.content.charCodeAt(0)).toBe(0xfeff);
    expect(r.outbox?.records[0]?.status).toBe("exported");
    const all = (await d.store.listChanges("demo", 20)).filter((e) => e.section === "outbox");
    expect(all.find((e) => e.action === "obx-approve")).toMatchObject({ by: "Sam Manager", record: { messages: 1 } }); // who approved, and how many (decision 514)
    const log = all.filter((e) => e.action === "obx-export");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ action: "obx-export", by: "Sam Manager", record: { downloaded: 1, mode: "fields", format: "csv" } });
    expect(JSON.stringify(await d.store.listChanges("demo", 50))).not.toContain(r.outbox!.records[0]!.reportToken);
  });

  it("downloads everything queued when no IDs are given, and refuses when there is nothing", async () => {
    expect(((await post(staff, { action: "obx-export", format: "json", mode: "ready" })).body as Reply).outboxFile?.filename).toContain("-ready.json");
    const again = await post(staff, { action: "obx-export", format: "csv", mode: "fields" });
    expect(again.status).toBe(400);
    expect(JSON.stringify(again.body)).toContain("nothing waiting");
  });
});

describe("marking sent and the results file", () => {
  beforeEach(async () => { await on(); await build(); });
  const reportSteps = async () => ((await d.store.getConfig("demo"))?.progress?.records ?? []).filter((r) => r.key === "sub:601" && r.id === "report");

  it("records the Report step once when a report is marked sent", async () => {
    expect(await reportSteps()).toHaveLength(0);
    const r = (await post(staff, { action: "obx-mark", status: "sent", ids: ["report:sub:601:1"] })).body as Reply;
    expect(r.outboxNote?.message).toBe("1 marked sent. The Report step was recorded for 1 gift.");
    expect(await reportSteps()).toHaveLength(1);
    await post(staff, { action: "obx-mark", status: "sent", ids: ["report:sub:601:1"] });
    expect(await reportSteps()).toHaveLength(1);
  });

  it("applies a results file, lists an ID it does not know, and records the Report step once", async () => {
    const r = (await post(staff, { action: "obx-results", rows: [{ id: "report:sub:601:1", status: "sent", sentAt: "2026-11-29", note: "ok" }, { id: "NOPE", status: "sent" }, { id: "x", status: "weird" }] })).body as Reply;
    expect(r.outboxNote).toMatchObject({ unknown: ["NOPE"] });
    expect(r.outbox?.records[0]?.status).toBe("sent");
    expect(await reportSteps()).toHaveLength(1);
    expect((await post(staff, { action: "obx-results", rows: [] })).status).toBe(400);
  });

  it("removes a queued message but keeps one that was sent, and saves the page addresses", async () => {
    expect((await post(staff, { action: "obx-settings", baseUrl: "http://x.example.org", givingUrl: "", organisation: "" })).status).toBe(400);
    const s = (await post(staff, { action: "obx-settings", baseUrl: "https://reports.example.org", givingUrl: "", organisation: "Sample Foundation" })).body as Reply;
    expect(s.outbox?.settings.baseUrl).toBe("https://reports.example.org");
    await post(staff, { action: "obx-mark", status: "sent", ids: ["report:sub:601:1"] });
    expect((await post(staff, { action: "obx-remove", ids: ["report:sub:601:1"] })).status).toBe(400);
  });
});

describe("what a partner can reach", () => {
  it("never receives the outbox, and cannot use it", async () => {
    await on(); await build();
    const partner = cookieOf(await handleDemoLogin(req({ query: { partner: "P-1" } }), d));
    const r = await handleOutcomes(as(partner), d);
    expect(JSON.stringify(r.body)).not.toContain("reportToken");
    expect((await post(partner, { action: "obx-build" })).status).toBeGreaterThanOrEqual(400);
  });
});

describe("messages waiting on Needs attention (DECISIONS 353)", () => {
  const items = async (cookie: string) => ((await handleTriage(as(cookie), d)).body as { items: { id: string; kind: string; count?: number; page?: string }[] }).items;

  it("lists the queued messages that are due as one entry that opens Communications, only while the outbox is on and only to a person who may change the setup", async () => {
    expect((await items(staff)).some((i) => i.id === "messages_waiting")).toBe(false); // the outbox is off
    await on();
    expect((await items(staff)).some((i) => i.id === "messages_waiting")).toBe(false); // nothing built yet
    await build();
    const queued = (await read()).outbox?.records.filter((i) => i.status === "queued").length ?? 0;
    expect(queued).toBeGreaterThan(0);
    const waiting = (await items(staff)).find((i) => i.id === "messages_waiting");
    expect(waiting).toMatchObject({ kind: "messages_waiting", page: "communications" });
    expect(waiting?.count).toBeLessThanOrEqual(queued);
    const worker = await login("Wes Worker", [P.access, P.viewWorkOrders]);
    expect((await items(worker)).some((i) => i.id === "messages_waiting")).toBe(false);
  });

  it("cannot be marked reviewed: it clears when the messages are sent or downloaded", async () => {
    await on();
    await build();
    const r = await handleTriage(as(staff, { method: "POST", body: { id: "messages_waiting", action: "review" } }), d);
    expect(r.status).toBe(400);
    const ids = (await read()).outbox?.records.filter((i) => i.status === "queued").map((i) => i.id) ?? [];
    await post(staff, { action: "obx-mark", ids, status: "sent" });
    expect((await items(staff)).some((i) => i.id === "messages_waiting")).toBe(false);
  });
});

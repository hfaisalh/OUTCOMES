/**
 * outbox-send-handler.test.ts
 *
 * What it does: tests sending email from OUTCOMES through /api/outcomes (DECISIONS 357) with a fake mail server: the settings are checked and never hold a password, nothing is sent without the second press, a confirmed sender and an address, a send marks messages sent and records the Report step, a failure keeps the reason without the address, and codes by email become available. Invented data only.
 * Who calls it: vitest. Depends on: handlers.ts, the store and the invented organisation in modules/23-outbox/fixture.ts.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import type { MailMessage, Mailer } from "../27-email/types";
import { FRAMEWORKS, FULL_LIBRARY, READY_FOR_REPORT, TYPES, WORK_ORDERS, world } from "../23-outbox/fixture";
import { handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { signToken } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = Date.parse("2026-11-29T09:00:00Z"), now = NOW_MS / 1000;
let n = 0;
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const as = (cookie: string, over: Partial<HttpRequest> = {}): HttpRequest => req({ headers: { cookie }, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
type Reply = { error?: string; outbox?: { records: { id: string; status: string; statusNote: string }[]; host?: { codesByEmail: boolean; ready: boolean; secretFound: boolean } }; outboxNote?: { message: string; problems?: string[] }; progress: { records: { key: string; id: string }[] } };

let d: Deps, staff: string, mails: MailMessage[], mailResult: { ok: true } | { ok: false; error: string };
const post = async (body: unknown) => handleOutcomes(as(staff, { method: "POST", body }), d);
const body = async (body: unknown) => (await post(body)).body as Reply;
const read = async () => (await handleOutcomes(as(staff), d)).body as Reply;
const mailer: Mailer = { async send(m) { mails.push(m); return mailResult; } };
const senders = { action: "obx-senders", senders: [{ id: "a", label: "Reports", name: "Sample Foundation", address: "reports@example.org", confirmed: true }], rules: [{ kinds: [], benefit: "", to: "", from: "a", fromName: "", replyTo: "" }] };

async function ready(over: { confirmed?: boolean } = {}): Promise<void> {
  await post({ action: "feature-set", id: "outbox", on: true });
  await body({ ...senders, senders: [{ ...senders.senders[0], confirmed: over.confirmed !== false }] });
  await body({ action: "obx-settings", baseUrl: "https://reports.example.org", givingUrl: "", organisation: "Sample Foundation", protection: "password", keepDonorEmail: true });
  await body({ action: "obx-email-save", provider: "smtp", enabled: true, host: "smtp.example.org", port: 587, username: "mailer", secretName: "EMAIL_PASSWORD" });
  const built = await body({ action: "obx-build" });
  await body({ action: "obx-approve", ids: (built.outbox?.records ?? []).map((i) => i.id) }); // a person approves before anything is sent (decision 514)
}

beforeEach(async () => {
  const w = world(); mails = []; mailResult = { ok: true };
  d = { store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true, mailer: () => mailer };
  await d.store.putConfig("demo", {
    ...defaultConfig(), orgKind: "test", orgName: "Sample Foundation", frameworks: FRAMEWORKS, outcomeTypes: TYPES, templates: FULL_LIBRARY, donorEmails: { "D-1": "donor@example.org", "D-2": "donor@example.org" },
    projects: [{ id: "P-1", name: "Sample Care Partners", status: "active" }], giftProjects: [{ id: "GP-1", name: "Aghosh Orphan Home", partnerIds: ["P-1"], crmNames: [] }],
    assignments: { records: w.assignments }, allocations: { records: w.allocations, counter: 2 }, progress: { records: READY_FOR_REPORT },
    beneficiaries: { records: [{ id: "B-0001", name: "Sample Beneficiary 022" }], counters: {} }, enrolments: { records: [{ id: "EN-0001", beneficiaryId: "B-0001" }], counter: 1 },
  } as never);
  await d.store.saveWorkOrders("demo", WORK_ORDERS);
  const t = signToken(SECRETS.launch, { typ: "launch", jti: `L${++n}`, sub: `u${n}`, name: "Sam Manager", org: "demo", perms: Object.values(P), iat: now, exp: now + 60 });
  staff = cookieOf(await handleLaunch(req({ query: { token: t } }), d));
});

describe("the mail server settings", () => {
  beforeEach(async () => { await post({ action: "feature-set", id: "outbox", on: true }); });
  it("saves a host and the name of the password setting, never a password, and the log holds no host or user", async () => {
    const r = await body({ action: "obx-email-save", provider: "smtp", enabled: true, host: "smtp.example.org", port: 587, username: "mailer", secretName: "EMAIL_PASSWORD", password: "hunter2" });
    expect(r.outboxNote?.message).toContain("Sending is switched on");
    expect(r.outbox?.host).toMatchObject({ ready: true }); // the answer already shows it, with no second load
    const saved = JSON.stringify(await d.store.getConfig("demo"));
    expect(saved).not.toContain("hunter2");
    expect(JSON.stringify(await d.store.listChanges("demo", 50))).not.toContain("smtp.example.org");
  });
  it("saves the Microsoft 365 choice with only IDs and a secret name, and the log holds no ID", async () => {
    const r = await body({ action: "obx-email-save", provider: "graph", enabled: true, tenantId: "11111111-2222-3333-4444-555555555555", clientId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", secretName: "EMAIL_GRAPH_SECRET" });
    expect(r.outbox?.host).toMatchObject({ email: { provider: "graph", tenantId: "11111111-2222-3333-4444-555555555555" } });
    expect(JSON.stringify(await d.store.listChanges("demo", 50))).not.toContain("aaaaaaaa");
  });
  it("refuses a setting name that could reach another secret, and a host that is a web address", async () => {
    expect((await post({ action: "obx-email-save", provider: "smtp", enabled: false, host: "", port: 587, username: "", secretName: "DATABASE_URL" })).status).toBe(400);
    expect((await post({ action: "obx-email-save", provider: "smtp", enabled: false, host: "https://smtp.example.org/x", port: 587, username: "", secretName: "EMAIL_PASSWORD" })).status).toBe(400);
  });
});

describe("sending", () => {
  it("sends nothing that a person has not approved (decision 514)", async () => {
    await ready();
    const ids = (await read()).outbox!.records.map((i) => i.id);
    await body({ action: "obx-approve", ids, off: true });
    const r = await post({ action: "obx-send", confirm: true });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toContain("for approval. Approve");
    expect(mails).toHaveLength(0);
  });
  it("refuses without the second press, then sends, marks sent, records the Report step and forgets the password", async () => {
    await ready();
    const q = await read();
    expect((await post({ action: "obx-send" })).status).toBe(400);
    expect(mails).toHaveLength(0);
    const r = await body({ action: "obx-send", confirm: true });
    expect(r.outboxNote?.message).toContain("1 sent");
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: "donor@example.org", from: "Sample Foundation <reports@example.org>" });
    expect(mails[0]!.html).toMatch(/\b[a-z]+-[a-z]+-[a-z]+-[2-9]{4}\b/); // the password is in the email for a password-protected report
    expect(r.outbox?.records[0]).toMatchObject({ id: q.outbox!.records[0]!.id, status: "sent" });
    expect(r.progress.records.some((p) => p.id === "report")).toBe(true);
    expect(JSON.stringify(await d.store.getConfig("demo"))).not.toMatch(/passwordPlain":"[a-z]/);
    expect((await post({ action: "obx-send", confirm: true })).status).toBe(400); // nothing waiting any more
  });
  it("leaves a message queued with the reason when its sender is not confirmed", async () => {
    await ready({ confirmed: false });
    const r = await body({ action: "obx-send", confirm: true });
    expect(r.outboxNote?.message).toContain("0 sent");
    expect(r.outboxNote?.problems?.join(" ")).toContain("not marked Confirmed");
    expect(mails).toHaveLength(0);
    expect(r.outbox?.records[0]?.status).toBe("queued");
  });
  it("marks a refused message failed with what the server said, without the donor's address", async () => {
    await ready();
    mailResult = { ok: false, error: "550 mailbox donor@example.org unavailable" };
    const r = await body({ action: "obx-send", confirm: true });
    expect(r.outbox?.records[0]?.status).toBe("failed");
    expect(r.outbox?.records[0]?.statusNote).toContain("Not sent: 550 mailbox (address) unavailable");
    expect(JSON.stringify(r)).not.toContain("donor@example.org");
  });
  it("says sending is not ready when there is no mail server", async () => {
    await ready(); delete d.mailer;
    expect((await body({ action: "obx-send", confirm: true })).error).toContain("not ready");
  });
});

describe("codes by email", () => {
  it("become available when the mail server works and a sender is confirmed", async () => {
    await ready();
    expect((await read()).outbox?.host).toMatchObject({ codesByEmail: true });
    delete d.mailer;
    expect((await read()).outbox?.host?.codesByEmail).toBe(false);
  });
  it("send a test email from the confirmed sender", async () => {
    await ready();
    const r = await body({ action: "obx-email-test", to: "me@example.org" });
    expect(r.outboxNote?.message).toContain("test email was sent");
    expect(mails[0]).toMatchObject({ to: "me@example.org", from: "Sample Foundation <reports@example.org>" });
    expect((await post({ action: "obx-email-test", to: "nope" })).status).toBe(400);
  });
});

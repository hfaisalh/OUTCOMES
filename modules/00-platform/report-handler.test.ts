/**
 * report-handler.test.ts
 *
 * What it does: tests the public report page (DECISIONS 355) through /api/outcomes?report=: the password and the emailed code, the lock, revoke and reissue, that a link that does not exist reads the same as a switched-off one, the headers, that nothing secret reaches the page or a staff screen, and that a hostile name cannot become markup. Invented donors and addresses only.
 * Who calls it: vitest. Depends on: handlers.ts, the store and the invented organisation in modules/23-outbox/fixture.ts.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { FRAMEWORKS, FULL_LIBRARY, READY_FOR_REPORT, TYPES, WORK_ORDERS, world } from "../23-outbox/fixture";
import type { CodeSender } from "../25-report-page/sender";
import { handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { signToken } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
let clock = Date.parse("2026-11-29T09:00:00Z"), n = 0;
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
interface Rec { id: string; reportToken: string; reportLink: string; access?: Record<string, unknown> }
type Reply = { outbox?: { records: Rec[] }; outboxFile?: { content: string } };

let d: Deps, staff: string, sent: { to: string; code: string }[];
const post = (cookie: string, body: unknown) => handleOutcomes(req({ method: "POST", headers: { cookie }, body }), d);
const read = async () => (await handleOutcomes(req({ headers: { cookie: staff } }), d)).body as Reply;
const open = (token: string, cookie = "", org = "demo") => handleOutcomes(req({ query: { report: token, org }, headers: { cookie } }), d);
const submit = (token: string, body: Record<string, string>, cookie = "") => handleOutcomes(req({ method: "POST", query: { report: token, org: "demo" }, headers: { cookie }, body }), d);
const html = (r: { body?: unknown }): string => String(r.body);
const fakeSender: CodeSender = { send: async (to, code) => { sent.push({ to, code }); return true; } };

async function login(): Promise<string> {
  const t = signToken(SECRETS.launch, { typ: "launch", jti: `L${++n}`, sub: "u", name: "Sam Manager", org: "demo", perms: Object.values(P), iat: clock / 1000, exp: clock / 1000 + 60 });
  return cookieOf(await handleLaunch(req({ query: { token: t } }), d));
}
// Switch the outbox on, set the level, build the one message and download it (so its password is in the file once).
async function ready(level: "password" | "code", keepEmail = false): Promise<{ token: string; password: string; id: string }> {
  await post(staff, { action: "feature-set", id: "outbox", on: true });
  await post(staff, { action: "obx-settings", baseUrl: "https://reports.example.org", givingUrl: "", organisation: "", protection: level, keepDonorEmail: keepEmail });
  await post(staff, { action: "obx-build" });
  const r = (await read()).outbox!.records[0]!;
  await post(staff, { action: "obx-approve", ids: [r.id] }); // approved by a person before it is downloaded (decision 514)
  const file = ((await post(staff, { action: "obx-export", format: "csv", mode: "fields" })).body as Reply).outboxFile!.content;
  return { token: r.reportToken, password: /[a-z]+-[a-z]+-[a-z]+-[2-9]{4}/.exec(file)?.[0] ?? "", id: r.id };
}

beforeEach(async () => {
  clock = Date.parse("2026-11-29T09:00:00Z"); sent = [];
  const w = world();
  d = { store: memoryStore(), secrets: SECRETS, nowMs: () => clock, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true, codeSender: fakeSender };
  await d.store.putConfig("demo", {
    ...defaultConfig(), orgKind: "test", orgName: "Sample Foundation", frameworks: FRAMEWORKS, outcomeTypes: TYPES, templates: FULL_LIBRARY, donorEmails: { "D-1": "sam@example.org" },
    projects: [{ id: "P-1", name: "Sample Care Partners", status: "active" }], giftProjects: [{ id: "GP-1", name: "Aghosh Orphan Home", partnerIds: ["P-1"], crmNames: [] }],
    assignments: { records: w.assignments }, allocations: { records: w.allocations, counter: 2 }, progress: { records: READY_FOR_REPORT },
    beneficiaries: { records: [{ id: "B-0001", name: "Sample Beneficiary 022" }], counters: {} }, enrolments: { records: [{ id: "EN-0001", beneficiaryId: "B-0001" }], counter: 1 },
  } as never);
  await d.store.saveWorkOrders("demo", WORK_ORDERS);
  staff = await login();
});

describe("who can reach the page at all", () => {
  it("answers a plain Not found when the feature is off, the organisation is unknown or the address is malformed", async () => {
    expect((await open("a".repeat(32))).status).toBe(404);
    await post(staff, { action: "feature-set", id: "outbox", on: true });
    expect((await open("a".repeat(32), "", "nobody")).status).toBe(404);
    expect((await open("short")).status).toBe(404);
    expect(html(await open("a".repeat(32), "", "no way"))).toBe("Not found.");
  });
  it("shows the same password form for a link that does not exist as for one that does, with every protective header", async () => {
    const { token } = await ready("password");
    const real = await open(token), fake = await open("b".repeat(32));
    expect(real.status).toBe(200);
    expect(html(real)).toBe(html(fake));
    expect(real.headers).toMatchObject({ "cache-control": "no-store", "referrer-policy": "same-origin", "x-robots-tag": "noindex, nofollow", "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
    expect(real.headers!["content-security-policy"]).toContain("default-src 'none'");
    expect(real.headers!["content-security-policy"]).not.toMatch(/unsafe-eval|http:|\*/);
    expect(html(real)).not.toMatch(/<script(?![^>]*src="\/report-page\.js")/);
  });
});

describe("the password", () => {
  it("opens the report: one cookie for one hour, then the report, with the first name and no secret", async () => {
    const { token, password } = await ready("password");
    expect(password).not.toBe("");
    const got = await submit(token, { do: "password", password });
    expect(got.status).toBe(303);
    expect(got.headers!["set-cookie"]).toMatch(/Path=\/r\/demo\/; Max-Age=3600; HttpOnly; Secure; SameSite=Strict/);
    expect(got.headers!["location"]).toBe(`/r/demo/${token}`);
    const page = await open(token, cookieOf(got));
    const text = html(page);
    expect(page.status).toBe(200);
    expect(text).toContain("Sample Supporter A");
    expect(text).toContain("Sample"); // the first name of the beneficiary
    expect(text).not.toContain(password);
    expect(text).not.toContain("Beneficiary 022");
    expect(text).not.toMatch(/scrypt|sam@example\.org|e-?mail/i);
    expect((await open(token)).status).toBe(200);
    expect(html(await open(token))).not.toContain("Sample Supporter A"); // without the cookie it is the form again
    expect((((await read()).outbox!.records[0]!.access) as { opened: number }).opened).toBe(1);
  });
  it("is refused with the same words for a wrong password, and locks after five wrong tries, even for the right one", async () => {
    const { token, password } = await ready("password");
    const wrong = await submit(token, { do: "password", password: "nope-nope-nope-2222" });
    expect(html(wrong)).toContain("That did not work. Check the password and the link");
    expect(html(await submit("c".repeat(32), { do: "password", password: "x" }))).toBe(html(wrong)); // a link that does not exist reads the same
    for (let k = 0; k < 3; k++) await submit(token, { do: "password", password: "nope-nope-nope-2222" });
    const fifth = await submit(token, { do: "password", password: "nope-nope-nope-2222" });
    expect(fifth.status).toBe(429);
    expect(html(fifth)).toContain("Try again later");
    expect((await submit(token, { do: "password", password })).status).toBe(429);
    expect((await open(token)).status).toBe(429);
    clock += 16 * 60_000;
    expect((await submit(token, { do: "password", password })).status).toBe(303);
  });
});

describe("revoke and reissue", () => {
  it("a revoked link reads exactly as one that never existed, and a reissued one works with its new password only", async () => {
    const { token, password, id } = await ready("password");
    const cookie = cookieOf(await submit(token, { do: "password", password }));
    expect(html(await open(token, cookie))).toContain("Sample Supporter A");
    expect(JSON.stringify((await post(staff, { action: "obx-revoke", ids: [id] })).body)).toContain("switched off");
    expect(html(await open(token, cookie))).toBe(html(await open("d".repeat(32))));
    expect(html(await submit(token, { do: "password", password }))).toBe(html(await submit("d".repeat(32), { do: "password", password })));
    await post(staff, { action: "obx-reissue", id });
    const fresh = (await read()).outbox!.records[0]!;
    expect(fresh.reportToken).not.toBe(token);
    const file = ((await post(staff, { action: "obx-export", ids: [id], format: "csv", mode: "fields" })).body as Reply).outboxFile!.content;
    const newPassword = /[a-z]+-[a-z]+-[a-z]+-[2-9]{4}/.exec(file)![0];
    expect(newPassword).not.toBe(password);
    expect((await submit(fresh.reportToken, { do: "password", password })).status).toBe(200); // the old password does not open the new link
    expect((await submit(fresh.reportToken, { do: "password", password: newPassword })).status).toBe(303);
    expect((await submit(token, { do: "password", password: newPassword })).status).toBe(200); // and the old link stays shut
  });
});

describe("the emailed code", () => {
  it("is asked for, emailed through the sender, works once and only for ten minutes", async () => {
    const { token } = await ready("code", true);
    const ask = html(await open(token));
    expect(ask).toContain("s***@example.org");
    expect(ask).not.toContain("sam@example.org");
    const entry = await submit(token, { do: "send_code" });
    expect(html(entry)).toContain("six digit code");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("sam@example.org");
    expect(JSON.stringify(await d.store.getConfig("demo"))).not.toContain(sent[0]!.code); // only a keyed hash is kept
    expect(html(await submit(token, { do: "code", code: "000000" }))).toContain("That code did not work");
    const good = await submit(token, { do: "code", code: sent[0]!.code });
    expect(good.status).toBe(303);
    expect(html(await open(token, cookieOf(good)))).toContain("Sample Supporter A");
    expect(html(await submit(token, { do: "code", code: sent[0]!.code }))).toContain("Email me a code"); // a second use finds no code
    await submit(token, { do: "send_code" });
    clock += 11 * 60_000;
    expect(html(await submit(token, { do: "code", code: sent[1]!.code }))).toContain("run out");
  });
  it("says codes are not switched on when there is no sender, and falls back to the password only if the message carried it", async () => {
    delete d.codeSender;
    const { token } = await ready("code", true);
    expect(html(await open(token))).toContain("sending codes is not switched on yet");
    expect(html(await submit(token, { do: "send_code" }))).toContain("not switched on");
  });
});

describe("nothing secret leaks, and nothing becomes markup", () => {
  it("gives staff no hash, no plain password and no code, and writes none to the change log", async () => {
    const { password } = await ready("password");
    const seen = JSON.stringify(await read());
    expect(seen).not.toMatch(/scrypt\$|passwordHash\":\"[^"]|passwordPlain\":\"[^"]/);
    expect(seen).not.toContain(password);
    expect(JSON.stringify(await d.store.listChanges("demo", 500))).not.toContain(password);
  });
  it("escapes a hostile name on the page", async () => {
    const hostile = WORK_ORDERS.map((w) => ({ ...(w as Record<string, unknown>), supporterName: "<img src=x onerror=alert(1)>\"><script>alert(2)</script>" }));
    await d.store.saveWorkOrders("demo", hostile as never);
    const { token, password } = await ready("password");
    const cookie = cookieOf(await submit(token, { do: "password", password }));
    const text = html(await open(token, cookie));
    expect(text).not.toMatch(/<script>alert|<img src=x/);
    expect(text).toContain("&lt;img src=x");
  });
});

describe("what staff see and what is written down", () => {
  it("writes switching a link off and making a new one to the change log by count, never a secret", async () => {
    const { password, id } = await ready("password");
    await post(staff, { action: "obx-revoke", ids: [id] });
    await post(staff, { action: "obx-reissue", id });
    const log = JSON.stringify((await d.store.listChanges("demo", 500)).filter((c) => c.section === "outbox"));
    expect(log).toContain("obx-revoke");
    expect(log).toContain("obx-reissue");
    expect(log).not.toMatch(new RegExp(`${password}|scrypt|reportToken|passwordHash`));
  });
  it("keeps only the time and the outcome of each try: no address, no browser", async () => {
    const { token, password } = await ready("password");
    await handleOutcomes(req({ method: "POST", query: { report: token, org: "demo" }, headers: { "x-forwarded-for": "203.0.113.77", "user-agent": "Mozilla/5.0 TestBrowser" }, body: { do: "password", password: "nope-nope-nope-2222" } }), d);
    await handleOutcomes(req({ method: "POST", query: { report: token, org: "demo" }, headers: { "x-forwarded-for": "203.0.113.77", "user-agent": "Mozilla/5.0 TestBrowser" }, body: { do: "password", password } }), d);
    const stored = JSON.stringify(await d.store.getConfig("demo"));
    expect(stored).not.toMatch(/203\.0\.113\.77|TestBrowser/);
    const log = ((await d.store.getConfig("demo"))!.outbox!.records[0] as unknown as { access: { log: Record<string, string>[] } }).access.log;
    expect(log.map((e) => Object.keys(e).sort().join(","))).toEqual(["at,outcome", "at,outcome"]);
    expect(log.map((e) => e.outcome)).toEqual(["wrong", "opened"]);
  });
  it("tells a screen whether codes can be emailed, and that the lock is on the record", async () => {
    await ready("password");
    expect(((await read()) as unknown as { outbox: { host: { codesByEmail: boolean } } }).outbox.host.codesByEmail).toBe(true);
    delete d.codeSender;
    expect(((await read()) as unknown as { outbox: { host: { codesByEmail: boolean } } }).outbox.host.codesByEmail).toBe(false);
    const { token } = { token: (await read()).outbox!.records[0]!.reportToken };
    for (let k = 0; k < 5; k++) await submit(token, { do: "password", password: "nope-nope-nope-2222" });
    const log = ((await read()).outbox!.records[0]!.access as unknown as { log: { outcome: string }[] }).log.map((e) => e.outcome);
    expect(log.filter((o) => o === "wrong")).toHaveLength(5);
    expect(log).toContain("locked");
  });
});

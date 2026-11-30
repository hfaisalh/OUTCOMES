/**
 * dashboard-view.test.ts
 *
 * What it does: tests, on invented data, that a dashboard-only account gets the figures' records with no donor, beneficiary or staff details (DECISIONS 379), and can change nothing.
 * Who calls it: vitest. Depends on: the handlers, the memory store and the sample setup. Invented data throughout.
 */
import { describe, expect, it } from "vitest";
import { handleConfig, handleOutcomes, handleWorkOrders, handleDemoLogin, type Deps, type HttpRequest } from "./handlers";
import { handleSignIn } from "./signin-handler";
import { defaultConfig, memoryStore } from "./store";

const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => r.headers?.["set-cookie"]?.split(";")[0] as string;

describe("a dashboard-only account", () => {
  it("reads trimmed records, with no names or contact details, and changes nothing", async () => {
    const d: Deps = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => Date.parse("2026-11-30T09:00:00Z"), newId: (() => { let n = 0; return () => `id${++n}`; })(), connector: () => null, storage: "memory", demoLogin: true };
    await d.store.putConfig("demo", { ...defaultConfig(), orgKind: "test" });
    const admin = cookieOf(await handleDemoLogin(req(), d));
    const as = (cookie: string, body: unknown) => handleOutcomes(req({ method: "POST", headers: { cookie }, body }), d);
    expect((await as(admin, { action: "sample-load" })).status).toBe(200);
    expect((await as(admin, { action: "sample-scenario-load" })).status).toBe(200);
    await handleSignIn(req({ method: "POST", headers: { cookie: admin, "content-type": "application/json" }, body: { action: "user-add", email: "viewer@example.org", name: "Sample Viewer", role: "viewer", password: "invented-temporary-phrase" } }), d);
    const first = cookieOf(await handleSignIn(req({ method: "POST", headers: { "content-type": "application/json" }, body: { email: "viewer@example.org", password: "invented-temporary-phrase" } }), d));
    const cookie = cookieOf(await handleSignIn(req({ method: "POST", headers: { cookie: first, "content-type": "application/json" }, body: { action: "password-change", current: "invented-temporary-phrase", next: "invented-newer-phrase" } }), d));
    const get = { headers: { cookie } };

    const orders = await handleWorkOrders(req(get), d);
    const out = await handleOutcomes(req(get), d);
    expect([orders.status, out.status, (await handleConfig(req(get), d)).status]).toEqual([200, 200, 200]);
    const sent = JSON.stringify([orders.body, out.body]);
    expect(sent).not.toMatch(/Sample Supporter|Sample Beneficiary|"contacts"|"logins"|Sample Viewer/);
    const body = out.body as { beneficiaries: { records: { name: string; idNumber: string }[] }; projects: unknown[]; assignments: { records: unknown[] }; releaseLog?: unknown; templates?: unknown };
    expect(body.beneficiaries.records.length).toBeGreaterThan(0);
    expect(body.beneficiaries.records.every((b) => b.name === "" && (b.idNumber === "" || b.idNumber === "yes"))).toBe(true);
    expect(body.assignments.records.length).toBeGreaterThan(0);
    // Each part keeps the shape the page expects: the same kind of value as an administrator is sent.
    const full = (await handleOutcomes(req({ headers: { cookie: admin } }), d)).body as Record<string, unknown>;
    const trimmed = out.body as Record<string, unknown>;
    for (const k of Object.keys(trimmed)) if (k in full) expect([k, Array.isArray(trimmed[k]), typeof trimmed[k]]).toEqual([k, Array.isArray(full[k]), typeof full[k]]);
    expect([body.releaseLog, body.templates]).toEqual([[], undefined]);

    expect((await as(cookie, { action: "asg-confirm" })).status).toBe(403);
    expect((await handleOutcomes(req({ ...get, query: { history: "gift:x" } }), d)).status).toBe(403);
  });
});

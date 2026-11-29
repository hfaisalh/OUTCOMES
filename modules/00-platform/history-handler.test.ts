/**
 * history-handler.test.ts
 *
 * What it does: tests the server's read of the change log for the timeline (DECISIONS 353) through /api/outcomes?history=: only the keys asked for, cut down to a few facts, the same permission as any read, bad requests refused, and nothing for a partner. Invented data only.
 * Who calls it: vitest. Depends on: handlers.ts, the store and the summaries in modules/24-timeline.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { signToken } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = Date.parse("2026-11-29T09:00:00Z"), now = NOW_MS / 1000;
let n = 0;
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const login = async (name: string, perms: string[], extra: Record<string, unknown> = {}) => cookieOf(await handleLaunch(req({ query: { token: signToken(SECRETS.launch, { typ: "launch", jti: `L${++n}`, sub: `u${n}`, name, org: "demo", perms, iat: now, exp: now + 60, ...extra } as never) } }), d));
let d: Deps, staff: string;
const history = (cookie: string, keys: unknown) => handleOutcomes(req({ headers: { cookie }, query: { history: typeof keys === "string" ? keys : JSON.stringify(keys) } }), d);
type Body = { changes: { at: string; by: string; section: string; key: string; change: string; fields: Record<string, string> }[] };

beforeEach(async () => {
  d = { store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true };
  await d.store.putConfig("demo", { ...defaultConfig(), orgKind: "test" } as never);
  await d.store.addChanges("demo", [
    { at: "2026-09-01T09:00:00.000Z", by: "Sam Manager", action: "asg-confirm", section: "assignments", key: "sub:601", change: "added", record: { key: "sub:601", partnerId: "P-1", how: "manual", at: "2026-09-01T08:59:00.000Z", note: "never sent" } },
    { at: "2026-09-02T09:00:00.000Z", by: "Sam Manager", action: "ben-set", section: "beneficiaries", key: "B-0001", change: "added", record: { id: "B-0001", name: "Sample Beneficiary 022", dob: "2016-04-02", idNumber: "X1", area: "Aghosh", status: "active" } },
    { at: "2026-09-03T09:00:00.000Z", by: "Sam Manager", action: "tpl-save", section: "templates", key: "sub:601", change: "added", record: { html: "<p>secret words</p>" } },
    { at: "2026-09-04T09:00:00.000Z", by: "Sam Manager", action: "asg-confirm", section: "assignments", key: "L20", change: "added", record: { key: "L20", partnerId: "P-1" } },
  ]);
  staff = await login("Sam Manager", Object.values(P));
});

describe("the history read", () => {
  it("gives the logged changes of the keys asked for, newest first, and no others", async () => {
    const r = await history(staff, ["sub:601"]);
    expect(r.status).toBe(200);
    const changes = (r.body as Body).changes;
    expect(changes.map((c) => c.section)).toEqual(["assignments"]); // the template entry has the same key but is not part of any timeline
    expect(changes[0]).toMatchObject({ by: "Sam Manager", key: "sub:601", change: "added", fields: { partnerId: "P-1", how: "manual" } });
    const both = (await history(staff, ["sub:601", "L20"])).body as Body;
    expect(both.changes.map((c) => c.key)).toEqual(["L20", "sub:601"]);
  });

  it("cuts every change down to a few facts: a beneficiary's details, a note and the words of a template never leave", async () => {
    const all = JSON.stringify((await history(staff, ["sub:601", "B-0001"])).body);
    for (const secret of ["Sample Beneficiary 022", "2016-04-02", "X1", "Aghosh", "never sent", "secret words"]) expect(all, secret).not.toContain(secret);
    expect(all).toContain('"status":"active"');
  });

  it("refuses a request that is not a short list of keys", async () => {
    for (const bad of ["not json", "{}", "[]", "[1]", '[""]', JSON.stringify(["x".repeat(121)]), JSON.stringify(Array.from({ length: 61 }, (_, i) => `k${i}`))]) expect((await history(staff, bad)).status, bad).toBe(400);
  });

  it("needs the permission to view work orders, and gives a partner's sign-in only its own slice", async () => {
    const nobody = await login("No Access", [P.access]);
    expect((await history(nobody, ["sub:601"])).status).toBe(403);
    const partner = await login("Pat Partner", ["outcomes.access", "outcomes.partner"], { partner: "P-1" });
    const r = await history(partner, ["sub:601"]);
    expect(JSON.stringify(r.body)).not.toContain("changes");
  });
});

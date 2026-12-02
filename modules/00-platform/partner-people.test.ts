/**
 * partner-people.test.ts
 *
 * What it does: checks a partner's roles and people through the real /api/outcomes endpoint (DECISIONS 421): a Viewer changes nothing, a Field officer works with costs but cannot answer or manage people, and the Administrator manages the partner's own people and keeps one administrator.
 * Who calls it: npm test. Depends on: handlers.ts, logins.ts, the partner roles, the memory store and the session token. Invented partners and people only.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { partnerPermsFor } from "../13-partner-portal/partner-access";
import { handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { SESSION_COOKIE, signToken, type Claims } from "./launch-token";
import { addLogin } from "./logins";
import { defaultConfig, memoryStore } from "./store";

const NOW_MS = 1_800_000_000_000, now = NOW_MS / 1000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const as = (role: "admin" | "field" | "viewer"): string => `${SESSION_COOKIE}=${signToken("s", { typ: "session", jti: `s${++n}`, sub: "x", name: "Sample Person", org: "o", perms: [...partnerPermsFor(role)].filter((p) => p !== P.access).concat(P.access), partner: "p1", iat: now, exp: now + 3600 } as Claims)}`;
const post = (c: string, body: Record<string, unknown>): HttpRequest => ({ method: "POST", query: {}, headers: { cookie: c }, body });

async function ready(d: Deps): Promise<void> {
  const first = addLogin([], { email: "head@trust.example", name: "Sample Head", role: "partner", partnerId: "p1", access: "admin", password: "a-long-password-1" }, ["p1"]);
  if ("error" in first) throw new Error(first.error);
  await d.store.putConfig("o", { ...defaultConfig(), projects: [{ id: "p1", name: "Sample Trust", aliases: [], levels: [], types: [], status: "active", ddStatus: "approved" }] as never, logins: first.value });
}

describe("a partner's roles and people", () => {
  it("lets a Viewer change nothing, and says why", async () => {
    const d = deps(); await ready(d);
    const r = await handleOutcomes(post(as("viewer"), { action: "cost-add", date: "2027-01-01", category: "admin", amount: 10 }), d);
    expect([r.status, (r.body as { error: string }).error]).toEqual([403, "Your role only views. Ask your administrator."]);
  });
  it("lets a Field officer work on the ground but not answer for the partner or manage people", async () => {
    const d = deps(); await ready(d);
    expect((await handleOutcomes(post(as("field"), { action: "profile-set", profile: {} }), d)).status).toBe(403);
    expect((await handleOutcomes(post(as("field"), { action: "pnu-add", email: "x@trust.example", name: "X", access: "viewer", password: "a-long-password-2" }), d)).status).toBe(403);
    const slice = (await handleOutcomes({ method: "GET", query: {}, headers: { cookie: as("field") } }, d)).body as { role: string; people?: unknown };
    expect([slice.role, slice.people]).toEqual(["field", undefined]);
  });
  it("lets the Administrator add its own people and keeps one administrator", async () => {
    const d = deps(); await ready(d);
    const added = await handleOutcomes(post(as("admin"), { action: "pnu-add", email: "field@trust.example", name: "Sample Field", access: "field", password: "a-long-password-2" }), d);
    const people = (added.body as { people: { email: string; access: string }[] }).people;
    expect(people.map((p) => [p.email, p.access])).toEqual([["head@trust.example", "admin"], ["field@trust.example", "field"]]);
    const last = await handleOutcomes(post(as("admin"), { action: "pnu-active", email: "head@trust.example", active: false }), d);
    expect((last.body as { error: string }).error).toMatch(/at least one active administrator/);
  });
});

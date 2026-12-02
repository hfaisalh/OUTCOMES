/**
 * funder-handler.test.ts
 *
 * What it does: checks a funder's sign-in through the real /api/outcomes endpoint (DECISIONS 417): it sees only its own sent proposals, never a partner or a partner's price; a viewer cannot approve; an approver's approval releases the work; an administrator manages its own people and keeps one administrator; and a funder never reaches staff pages.
 * Who calls it: npm test. Depends on: handlers.ts, logins.ts, the memory store and the session token. Invented organisations and people only.
 */

import { describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { FUNDER_ROLE, funderPermsFor } from "../29-proposals/funder-access";
import { handleOutcomes, handleWorkOrders, type Deps, type HttpRequest } from "./handlers";
import { handleSignIn } from "./signin-handler";
import { SESSION_COOKIE, signToken, type Claims } from "./launch-token";
import { addLogin, sessionPartsFor } from "./logins";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "l", session: "s", cron: "c" };
const NOW_MS = 1_800_000_000_000, now = NOW_MS / 1000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const cookie = (perms: string[], extra: Partial<Claims> = {}): string => `${SESSION_COOKIE}=${signToken(SECRETS.session, { typ: "session", jti: `s${++n}`, sub: "sample", name: "Sample Person", org: "sample-org", perms, iat: now, exp: now + 3600, ...extra } as Claims)}`;
const STAFF = [P.access, P.viewWorkOrders, P.mapFrameworks, P.settings, P.approveRelease];
const funder = (access: "admin" | "approver" | "viewer", id = "FND-0001") => cookie(funderPermsFor(access, P.access), { funder: id });
const post = (c: string, body: Record<string, unknown>): HttpRequest => ({ method: "POST", query: {}, headers: { cookie: c }, body });
const get = (c: string): HttpRequest => ({ method: "GET", query: {}, headers: { cookie: c } });

async function ready(d: Deps): Promise<void> {
  await d.store.putConfig("sample-org", { ...defaultConfig(), categories: [{ id: "cat-water", name: "Water", frameworkId: "fw-pump" }] as never, frameworks: [{ id: "fw-pump", name: "Pump" }] as never, itemMap: { PUMP: "cat-water" }, projects: [{ id: "PRT-B", name: "Sample Builders", aliases: [] }] as never });
  for (const body of [
    { action: "prp-funder-add", name: "Sample Foundation", currency: "GBP" }, { action: "prp-funder-add", name: "Other Funder", currency: "GBP" },
    { action: "prp-cat-set", funderId: "FND-0001", itemId: "PUMP", itemName: "Small Pump", price: 150 },
    { action: "prp-create", name: "Water, Sindh", funderId: "FND-0001" }, { action: "prp-line-add", id: "P-0001", itemId: "PUMP", qty: 10, kind: "once" },
    { action: "prp-tranche-add", id: "P-0001", label: "On approval", trigger: "approval", releases: [{ lineId: "L1", qty: 4 }] },
    { action: "prp-quote-ask", id: "P-0001", lineIds: ["L1"], partnerIds: ["PRT-B"] }, { action: "prp-choose", id: "P-0001", lineId: "L1", partnerId: "PRT-B" },
    { action: "prp-send", id: "P-0001" },
    { action: "prp-create", name: "Not sent yet", funderId: "FND-0001" },
  ]) expect((await handleOutcomes(post(cookie(STAFF), body), d)).status, String(body.action)).toBe(200);
}

describe("a funder's sign-in", () => {
  it("sees only its own sent proposal and what waits for it, never a partner or a partner's price", async () => {
    const d = deps(); await ready(d);
    const r = await handleOutcomes(get(funder("viewer")), d);
    const body = r.body as { proposals: { id: string }[]; waiting: { proposalId: string; notice: string }[]; canApprove: boolean; people?: unknown };
    expect(body.proposals.map((p) => p.id)).toEqual(["P-0001"]);
    expect(body.waiting[0]?.notice).toMatch(/Add 10 × Small Pump/);
    expect(JSON.stringify(body)).not.toMatch(/Sample Builders|PRT-B|quotes/);
    expect([body.canApprove, body.people]).toEqual([false, undefined]);
  });
  it("lets an approver approve, which releases what is due, and refuses a viewer", async () => {
    const d = deps(); await ready(d);
    expect((await handleOutcomes(post(funder("viewer"), { action: "fnd-approve", id: "P-0001" }), d)).status).toBe(403);
    const r = await handleOutcomes(post(funder("approver"), { action: "fnd-approve", id: "P-0001" }), d);
    expect((r.body as { message: string }).message).toMatch(/you approved it/);
    expect((await d.store.listWorkOrders("sample-org")).map((w) => [w.key, w.quantity])).toEqual([["P-0001-L1-T1", 4]]);
    const after = r.body as { waiting: unknown[]; gifts: { stage: string }[] };
    expect([after.waiting.length, after.gifts.map((g) => g.stage)]).toEqual([0, ["Being arranged"]]);
  });
  it("cannot approve another funder's proposal", async () => {
    const d = deps(); await ready(d);
    expect((await handleOutcomes(post(funder("admin", "FND-0002"), { action: "fnd-approve", id: "P-0001" }), d)).status).toBe(400);
  });
  it("lets its administrator add its own people, and keeps one administrator", async () => {
    const d = deps(); await ready(d);
    const c = await d.store.getConfig("sample-org");
    const first = addLogin([], { email: "admin@sample.example", name: "Sample Admin", role: FUNDER_ROLE, funderId: "FND-0001", access: "admin", password: "a-long-password-1" }, [], ["FND-0001"]);
    if ("error" in first) throw new Error(first.error);
    await d.store.putConfig("sample-org", { ...c!, logins: first.value });
    const added = await handleOutcomes(post(funder("admin"), { action: "fnu-add", email: "finance@sample.example", name: "Sample Finance", access: "viewer", password: "a-long-password-2" }), d);
    expect((added.body as { people: { email: string; access: string }[] }).people.map((p) => [p.email, p.access])).toEqual([["admin@sample.example", "admin"], ["finance@sample.example", "compliance"]]); // the older name "viewer" is read as Compliance manager
    expect(((await handleOutcomes(post(funder("admin"), { action: "fnu-access", email: "admin@sample.example", access: "viewer" }), d)).body as { error: string }).error).toMatch(/at least one active administrator/);
    expect((await handleOutcomes(post(funder("approver"), { action: "fnu-add", email: "x@sample.example", name: "X", access: "admin", password: "a-long-password-3" }), d)).status).toBe(403);
  });
  it("never reaches a staff page", async () => {
    const d = deps(); await ready(d);
    expect((await handleWorkOrders(get(funder("admin")), d)).status).toBe(403);
  });
  it("lets staff look at the app as a funder, at the administrator level, and come back (DECISIONS 418)", async () => {
    const d = deps(); await ready(d);
    const r = await handleSignIn(post(cookie(STAFF), { action: "view-as", funder: "FND-0001" }), d);
    const asFunder = (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
    const screen = (await handleOutcomes(get(asFunder), d)).body as { funder: { id: string }; canApprove: boolean; people?: unknown[] };
    expect([screen.funder.id, screen.canApprove, Array.isArray(screen.people)]).toEqual(["FND-0001", true, true]);
    const back = await handleSignIn(post(asFunder, { action: "view-as", partner: "" }), d);
    expect(back.status).toBe(200);
    expect((await handleSignIn(post(cookie([P.access, P.viewWorkOrders]), { action: "view-as", funder: "FND-0001" }), d)).status).toBe(403);
  });
  it("signs in with only the funder permissions of its level and its funder's id", () => {
    const parts = sessionPartsFor({ email: "a@b.example", name: "A", role: FUNDER_ROLE, funderId: "FND-0001", access: "viewer", hash: "x" });
    expect(parts).toEqual({ perms: [P.access, "outcomes.funder"], funder: "FND-0001" });
  });
});

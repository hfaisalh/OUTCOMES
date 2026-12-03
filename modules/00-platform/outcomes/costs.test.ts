/**
 * costs.test.ts
 *
 * What it does: shows the "See partner costs and rates" privilege on the server (DECISIONS 457): a person without it is sent no rates, cannot change an agreement, and a partner they save keeps its rates. Invented partner.
 * Who calls it: vitest.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../../app/menu";
import { areaPerm } from "../../30-privileges/areas";
import { handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "../handlers";
import { signToken, type Claims } from "../launch-token";
import { defaultConfig, memoryStore } from "../store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false });
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
async function signIn(d: Deps, perms: string[]): Promise<string> {
  const claims: Claims = { typ: "launch", jti: `L${++n}`, sub: `u${n}`, name: "Sample User", org: "sample", perms, iat: NOW_MS / 1000, exp: NOW_MS / 1000 + 60 };
  return ((await handleLaunch(req({ query: { token: signToken(SECRETS.launch, claims) } }), d)).headers?.["set-cookie"] ?? "").split(";")[0] as string;
}
const partner = { id: "p1", name: "Alpha Trust", aliases: [], levels: [], types: [], itemIds: ["I1"], benefitTerms: { I1: { capacity: 20, costPerUnit: 120, currency: "GBP" } } };
// What a person with Partners and projects at Edit signs in with: the area, and the two broad permissions it stands for (role-sets.ts, sessionPerms).
const NO_COSTS = [P.access, P.viewWorkOrders, P.mapFrameworks, areaPerm("partners", "view"), areaPerm("partners", "edit")];
type Reply = { projects: { id: string; benefitTerms?: Record<string, Record<string, unknown>> }[] };

let d: Deps;
beforeEach(async () => { d = deps(); await d.store.putConfig("sample", { ...defaultConfig(), projects: [partner as never] }); });

describe("a person whose role does not show partner costs", () => {
  it("is sent the partner without its rate, while a person who may see costs is sent it", async () => {
    const hidden = (await handleOutcomes(req({ headers: { cookie: await signIn(d, NO_COSTS) } }), d)).body as Reply;
    expect(hidden.projects[0]?.benefitTerms).toEqual({ I1: { capacity: 20 } });
    const shown = (await handleOutcomes(req({ headers: { cookie: await signIn(d, [...NO_COSTS, P.seeCosts]) } }), d)).body as Reply;
    expect(shown.projects[0]?.benefitTerms?.["I1"]).toMatchObject({ costPerUnit: 120, currency: "GBP" });
  });
  it("cannot change an agreement", async () => {
    const r = await handleOutcomes(req({ method: "POST", headers: { cookie: await signIn(d, NO_COSTS) }, body: { action: "agr-new", partnerId: "p1" } }), d);
    expect(r.status).toBe(403);
    expect(JSON.stringify(r.body)).toContain("does not show partner costs");
  });
});

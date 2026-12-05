/**
 * org-relations.test.ts
 *
 * What it does: shows the Internal and External rule (DECISIONS 501), on its own and through the real requests:
 * making a super partner's organisation, and the platform console's create and edit. Invented organisations only.
 * Who calls it: vitest. Depends on: org-relations.ts, and the sign-in handler with the memory store.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { addProject } from "../06-projects/structure";
import { handleOutcomes, type Deps, type HttpRequest } from "../00-platform/handlers";
import { hashPassword } from "../00-platform/logins";
import { handleSignIn } from "../00-platform/signin-handler";
import { defaultConfig, memoryStore } from "../00-platform/store";
import { mayMake, relationLabel, relationOf } from "./org-relations";

describe("internal or external", () => {
  it("is External unless Internal was saved on purpose", () => {
    expect([relationOf("internal"), relationOf("external"), relationOf(undefined), relationOf("Internal")]).toEqual(["internal", "external", "external", "external"]);
    expect([relationLabel("internal"), relationLabel(undefined)]).toEqual(["Internal", "External"]);
  });
  it("lets only an internal organisation make another internal one; anyone may make an external one", () => {
    expect([mayMake("internal", "internal"), mayMake("internal", "external"), mayMake("external", "external"), mayMake(undefined, "external")]).toEqual(["", "", "", ""]);
    expect(mayMake(undefined, "internal")).toContain("Only an internal organisation");
    expect(mayMake("external", "internal")).toContain("Only an internal organisation");
  });
});

// --- Through the real requests ---
const PASS = "a-long-invented-password";
let n = 0, d: Deps;
const post = (body: unknown, cookie = ""): HttpRequest => ({ method: "POST", query: {}, headers: cookie ? { cookie } : {}, body });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const signIn = async (email: string): Promise<string> => cookieOf(await handleSignIn(post({ email, password: PASS }), d));
const platform = async (): Promise<string> => cookieOf(await handleSignIn(post({ action: "switch-org", org: "_platform" }, await signIn("pat@platform.org")), d));
const login = (email: string, role: string, over: Record<string, unknown> = {}) => ({ email, name: email.split("@")[0], role, hash: hashPassword(PASS), ...over });
const partners = addProject(addProject([], "Beta Relief").value, "Delta Aid").value.map((p, i) => ({ ...p, id: `p${i + 1}` }));
const make = async (partnerId: string, relation?: string) => handleSignIn(post({ action: "super-make", partnerId, ...(relation ? { relation } : {}) }, await signIn("ada@alpha.org")), d);
const linksSeen = async () => ((await handleOutcomes({ method: "GET", query: {}, headers: { cookie: await signIn("ada@alpha.org") } }, d)).body as { links?: { internal?: boolean } }).links;

beforeEach(async () => {
  d = { store: memoryStore(), secrets: { launch: "l", session: "s", cron: "c" }, nowMs: () => 1_800_000_000_000, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: false };
  await d.store.putConfig("_platform", { ...defaultConfig(), logins: [login("pat@platform.org", "platform")] } as never);
  await d.store.putConfig("alpha", { ...defaultConfig(), orgName: "Alpha Trust", orgKind: "test", projects: partners,
    logins: [login("ada@alpha.org", "admin"), login("bea@beta.org", "partner", { partnerId: "p1", access: "admin" }), login("dan@delta.org", "partner", { partnerId: "p2", access: "admin" })] } as never);
});

describe("making a super partner's organisation", () => {
  it("makes it External when nothing is chosen, and refuses Internal from an organisation that is not internal itself", async () => {
    expect((await make("p1")).status).toBe(200);
    expect(relationOf((await d.store.getConfig("bere"))?.orgRelation)).toBe("external");
    const refused = await make("p2", "internal");
    expect([refused.status, (refused.body as { error: string }).error]).toEqual([400, "Only an internal organisation can make another internal one. Make it External, or ask the AMAL Platform administrator."]);
    expect((await linksSeen())?.internal).toBeUndefined(); // so the window does not offer Internal
  });
  it("makes it Internal when an internal organisation chooses so, in the same step", async () => {
    await d.store.putConfig("alpha", { ...(await d.store.getConfig("alpha"))!, orgRelation: "internal" });
    expect((await linksSeen())?.internal).toBe(true);
    expect((await make("p1", "internal")).status).toBe(200);
    expect((await d.store.getConfig("bere"))?.orgRelation).toBe("internal");
    expect((await d.store.listChanges("alpha", 5)).some((e) => String((e.record as { note?: string }).note).includes("its own internal organisation"))).toBe(true);
  });
});

describe("the platform administrator", () => {
  it("sets Internal or External when making an organisation, and can change it later; saving a name alone keeps it", async () => {
    const pat = await platform();
    const made = await handleSignIn(post({ action: "platform-create-org", name: "Sister Office", kind: "stage", relation: "internal", adminName: "Sam", adminEmail: "sam@sister.org", adminPassword: PASS }, pat), d);
    const orgs = (made.body as { orgs: { id: string; name: string; relation: string }[] }).orgs;
    const sister = orgs.find((o) => o.name === "Sister Office")!;
    expect([sister.relation, orgs.find((o) => o.id === "alpha")!.relation]).toEqual(["internal", "external"]);
    await handleSignIn(post({ action: "platform-update-org", org: sister.id, name: "Sister Office UK" }, pat), d);
    expect((await d.store.getConfig(sister.id))?.orgRelation).toBe("internal");
    await handleSignIn(post({ action: "platform-update-org", org: "alpha", name: "Alpha Trust", relation: "internal" }, pat), d);
    expect((await d.store.getConfig("alpha"))?.orgRelation).toBe("internal");
  });
});

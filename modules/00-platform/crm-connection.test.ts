/**
 * crm-connection.test.ts
 *
 * What it does: shows an organisation's CRM connection being set from a screen (DECISIONS 467, 468): what may be typed, that a key is locked before it is
 * saved and never comes back, and who may set it. Invented addresses and keys only.
 * Who calls it: vitest. Depends on: crm-connection.ts, secret-box.ts and store.ts.
 */
import { describe, expect, it } from "vitest";
import { cleanConnection, connectionView, crmConnectionRequest, type ConnectionDeps } from "./crm-connection";
import { unseal } from "./secret-box";
import { defaultConfig, type CrmSetting, type OrgConfig } from "./store";

// --- A pretend store ---
const SECRET = "the-servers-secret";
function deps(start: OrgConfig = defaultConfig()): ConnectionDeps & { saved: () => OrgConfig; forgotten: () => number } {
  let config = start;
  let forgotten = 0;
  return { getConfig: async () => config, putConfig: async (_o, c) => { config = c; }, test: (c) => (c.crm.kind === "api" ? Promise.resolve({ ok: true, checks: [] }) : null), secret: SECRET, forgetLastRead: async () => { forgotten++; }, saved: () => config, forgotten: () => forgotten };
}
const NONE: CrmSetting = { kind: "none" };
const good = { baseUrl: "https://crm.example.org/api/outcomes/v1/", token: "sample-read-key-0000000001", reportToken: "sample-report-key-0000000002" };
const api = (c: CrmSetting) => c as Extract<CrmSetting, { kind: "api" }>;

// --- Examples ---
describe("what may be typed", () => {
  it("accepts an https address and the two keys, and locks the keys", () => {
    const r = cleanConnection(good, NONE, SECRET);
    if ("error" in r) throw new Error(r.error);
    expect(api(r.setting).baseUrl).toBe("https://crm.example.org/api/outcomes/v1");
    expect(JSON.stringify(r.setting)).not.toContain("sample-read-key");
    expect(unseal(api(r.setting).tokenSealed ?? "", SECRET)).toBe("sample-read-key-0000000001");
    expect(unseal(api(r.setting).reportTokenSealed ?? "", SECRET)).toBe("sample-report-key-0000000002");
  });
  it("refuses an address that is not https, or that carries a name and password", () => {
    expect("error" in cleanConnection({ ...good, baseUrl: "http://crm.example.org/api" }, NONE, SECRET)).toBe(true);
    expect("error" in cleanConnection({ ...good, baseUrl: "https://user:pass@crm.example.org/api" }, NONE, SECRET)).toBe(true);
  });
  it("refuses something that is not a key, the same key twice, and a connection with no read key", () => {
    expect("error" in cleanConnection({ ...good, token: "too short" }, NONE, SECRET)).toBe(true);
    expect("error" in cleanConnection({ ...good, reportToken: good.token }, NONE, SECRET)).toBe(true);
    expect("error" in cleanConnection({ ...good, token: "" }, NONE, SECRET)).toBe(true);
  });
  it("lets the report-back key be left out", () => {
    const r = cleanConnection({ ...good, reportToken: "" }, NONE, SECRET);
    expect("setting" in r && api(r.setting).reportTokenSealed).toBeUndefined();
  });
  it("takes the report-back key away on its own and keeps the read key (DECISIONS 482)", () => {
    const first = cleanConnection(good, NONE, SECRET);
    if ("error" in first) throw new Error(first.error);
    const r = cleanConnection({ baseUrl: good.baseUrl, token: "", reportToken: "", clearReport: true }, first.setting, SECRET);
    if ("error" in r) throw new Error(r.error);
    expect(api(r.setting).reportTokenSealed).toBeUndefined();
    expect(unseal(api(r.setting).tokenSealed ?? "", SECRET)).toBe("sample-read-key-0000000001");
    // Without the word to clear it, an empty box keeps the saved key.
    const kept = cleanConnection({ baseUrl: good.baseUrl, token: "", reportToken: "" }, first.setting, SECRET);
    expect("setting" in kept && api(kept.setting).reportTokenSealed).toBeTruthy();
  });
  it("says so when the server has nothing to lock a key with", () => {
    expect("error" in cleanConnection(good, NONE, "")).toBe(true);
  });
});

describe("changing a saved connection", () => {
  it("keeps the saved keys when the key boxes are left empty", () => {
    const first = cleanConnection(good, NONE, SECRET);
    if ("error" in first) throw new Error(first.error);
    const moved = cleanConnection({ baseUrl: "https://crm2.example.org/api/outcomes/v1", token: "", reportToken: "" }, first.setting, SECRET);
    if ("error" in moved) throw new Error(moved.error);
    expect(api(moved.setting).baseUrl).toBe("https://crm2.example.org/api/outcomes/v1");
    expect(unseal(api(moved.setting).tokenSealed ?? "", SECRET)).toBe("sample-read-key-0000000001");
  });
});

describe("setting a connection", () => {
  it("is for a platform administrator only", async () => {
    const d = deps();
    const r = await crmConnectionRequest("crm-connect", good, { org: "sample", platform: false }, d);
    expect([r.status, d.saved().crm.kind]).toEqual([403, "none"]);
  });
  it("answers with whether keys are saved, never with a key", async () => {
    const d = deps();
    const r = await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    expect(r.body).toEqual({ ok: true, movedTo: false, connection: { baseUrl: "https://crm.example.org/api/outcomes/v1", hasRead: true, hasReport: true } });
    expect(JSON.stringify(r.body)).not.toMatch(/sample-read-key|v1\./);
  });
  it("is taken away, keys and all, by an empty address", async () => {
    const d = deps();
    await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    await crmConnectionRequest("crm-connect", { baseUrl: "" }, { org: "sample", platform: true }, d);
    expect(d.saved().crm).toEqual({ kind: "upload" });
  });
});

describe("moving a connection to another address (decision 474)", () => {
  it("makes the next pick-up read everything again, since the last read was of the other CRM", async () => {
    const d = deps();
    await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    expect(d.forgotten()).toBe(1); // a first connection starts from the beginning too
    const moved = await crmConnectionRequest("crm-connect", { baseUrl: "https://live.example.org/api/outcomes/v1", token: "", reportToken: "" }, { org: "sample", platform: true }, d);
    expect([d.forgotten(), moved.body["movedTo"]]).toEqual([2, true]);
  });
  it("keeps the place of the last read when only a key is replaced", async () => {
    const d = deps();
    await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    await crmConnectionRequest("crm-connect", { ...good, token: "another-read-key-0000000003" }, { org: "sample", platform: true }, d);
    expect(d.forgotten()).toBe(1);
  });
});

describe("reading everything again (decision 476)", () => {
  it("forgets the last read for an organisation with a connection, and is refused without one", async () => {
    const d = deps();
    expect((await crmConnectionRequest("crm-reread", {}, { org: "sample", platform: false }, d)).status).toBe(409);
    await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    const before = d.forgotten();
    expect((await crmConnectionRequest("crm-reread", {}, { org: "sample", platform: false }, d)).status).toBe(200);
    expect(d.forgotten()).toBe(before + 1);
  });
});

describe("trying a connection", () => {
  it("is open to anyone who may change settings, and says so when no address is set", async () => {
    expect((await crmConnectionRequest("crm-test", {}, { org: "sample", platform: false }, deps())).status).toBe(409);
    const set = deps({ ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api", tokenEnv: "", tokenSealed: "v1.a.b.c" } });
    expect((await crmConnectionRequest("crm-test", {}, { org: "sample", platform: false }, set)).body).toEqual({ ok: true, checks: [] });
  });
});

describe("what the page is told", () => {
  it("is the address and whether each key is saved", () => {
    expect(connectionView({ ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api", tokenEnv: "", tokenSealed: "v1.a.b.c" } })).toEqual({ baseUrl: "https://crm.example.org/api", hasRead: true, hasReport: false });
  });
  it("is nothing for an organisation on uploaded files", () => {
    expect(connectionView({ ...defaultConfig(), crm: { kind: "upload" } })).toBeUndefined();
  });
});

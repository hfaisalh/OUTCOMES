/**
 * crm-connection.test.ts
 *
 * What it does: shows who may set an organisation's CRM connection and what may be typed (DECISIONS 467). Invented addresses only.
 * Who calls it: vitest. Depends on: crm-connection.ts and store.ts.
 */
import { describe, expect, it } from "vitest";
import { cleanConnection, connectionView, crmConnectionRequest, type ConnectionDeps } from "./crm-connection";
import { defaultConfig, type OrgConfig } from "./store";

// --- A pretend store ---
function deps(start: OrgConfig = defaultConfig()): ConnectionDeps & { saved: () => OrgConfig } {
  let config = start;
  return { getConfig: async () => config, putConfig: async (_o, c) => { config = c; }, test: (c) => (c.crm.kind === "api" ? Promise.resolve({ ok: true, checks: [] }) : null), saved: () => config };
}
const good = { baseUrl: "https://crm.example.org/api/outcomes/v1/", tokenEnv: "CRM_READ_SAMPLE", reportTokenEnv: "CRM_REPORT_SAMPLE" };

// --- Examples ---
describe("what may be typed", () => {
  it("accepts an https address and two setting names that start with CRM_", () => {
    expect(cleanConnection(good)).toEqual({ setting: { kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "CRM_READ_SAMPLE", reportTokenEnv: "CRM_REPORT_SAMPLE" } });
  });
  it("refuses an address that is not https, or that carries a name and password", () => {
    expect("error" in cleanConnection({ ...good, baseUrl: "http://crm.example.org/api" })).toBe(true);
    expect("error" in cleanConnection({ ...good, baseUrl: "https://user:pass@crm.example.org/api" })).toBe(true);
  });
  it("refuses the name of any other server secret", () => {
    for (const tokenEnv of ["DATABASE_URL", "SESSION_SECRET", "LAUNCH_SECRET", "crm_read", "CRM_"]) expect("error" in cleanConnection({ ...good, tokenEnv })).toBe(true);
  });
  it("refuses one name for both keys, and lets the report-back key be left out", () => {
    expect("error" in cleanConnection({ ...good, reportTokenEnv: good.tokenEnv })).toBe(true);
    expect(cleanConnection({ ...good, reportTokenEnv: "" })).toEqual({ setting: { kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "CRM_READ_SAMPLE" } });
  });
});

describe("setting a connection", () => {
  it("is for a platform administrator only", async () => {
    const d = deps();
    const r = await crmConnectionRequest("crm-connect", good, { org: "sample", platform: false }, d);
    expect([r.status, d.saved().crm.kind]).toEqual([403, "none"]);
  });
  it("saves the address and the names, never a key", async () => {
    const d = deps();
    const r = await crmConnectionRequest("crm-connect", good, { org: "sample", platform: true }, d);
    expect(r.status).toBe(200);
    expect(d.saved().crm).toEqual({ kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "CRM_READ_SAMPLE", reportTokenEnv: "CRM_REPORT_SAMPLE" });
  });
  it("is taken away by an empty address, which puts the organisation back on uploaded files", async () => {
    const d = deps({ ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api", tokenEnv: "CRM_READ_SAMPLE" } });
    await crmConnectionRequest("crm-connect", { baseUrl: "" }, { org: "sample", platform: true }, d);
    expect(d.saved().crm).toEqual({ kind: "upload" });
  });
});

describe("trying a connection", () => {
  it("is open to anyone who may change settings, and says so when no address is set", async () => {
    expect((await crmConnectionRequest("crm-test", {}, { org: "sample", platform: false }, deps())).status).toBe(409);
    const set = deps({ ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api", tokenEnv: "CRM_READ_SAMPLE" } });
    expect((await crmConnectionRequest("crm-test", {}, { org: "sample", platform: false }, set)).body).toEqual({ ok: true, checks: [] });
  });
});

describe("what the page is told", () => {
  const api: OrgConfig = { ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api", tokenEnv: "CRM_READ_SAMPLE" } };
  it("is the address and the names, for the card of a platform administrator", () => {
    expect(connectionView(api)).toEqual({ baseUrl: "https://crm.example.org/api", tokenEnv: "CRM_READ_SAMPLE", reportTokenEnv: "" });
  });
  it("is nothing for an organisation on uploaded files", () => {
    expect(connectionView({ ...defaultConfig(), crm: { kind: "upload" } })).toBeUndefined();
  });
});

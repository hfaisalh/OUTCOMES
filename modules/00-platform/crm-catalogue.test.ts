/**
 * crm-catalogue.test.ts
 *
 * What it does: checks the "Read the catalogue" request: the items are kept, a CRM without the call changes nothing, and an organisation with no connection is told so. Invented data only.
 * Who calls it: npm test. Depends on: crm-catalogue.ts.
 */

import { describe, expect, it } from "vitest";
import { CatalogueNotOffered } from "../01c-crm-connector/catalogue-reader.js";
import { ConnectorError } from "../01c-crm-connector/reader.js";
import { crmCatalogueRequest, type CatalogueDeps } from "./crm-catalogue.js";
import { defaultConfig, type OrgConfig } from "./store.js";

const api: OrgConfig = { ...defaultConfig(), crm: { kind: "api", baseUrl: "https://crm.example.org/api/outcomes/v1", tokenEnv: "", tokenSealed: "locked" } };
function deps(config: OrgConfig | null, read: CatalogueDeps["read"]): CatalogueDeps & { saved: OrgConfig[] } {
  const saved: OrgConfig[] = [];
  return { saved, getConfig: async () => config, putConfig: async (_o, c) => void saved.push(c), read };
}
const rows = [{ item_id: "1", item_code: "SAMPLE-001", item_name: "Sample Pump", item_feedback: "2" }, { item_id: "2", item_code: "SAMPLE-002", item_name: "Sample Fund", item_feedback: "1" }];

describe("Read the catalogue", () => {
  it("keeps the CRM's items as the organisation's catalogue and leaves the connection as it is", async () => {
    const d = deps(api, () => Promise.resolve(rows));
    const r = await crmCatalogueRequest("org", d);
    expect(r.body).toMatchObject({ ok: true, items: 2, feedback: 1 });
    expect(d.saved[0]?.itemCatalogue).toEqual([{ id: "SAMPLE-001", name: "Sample Pump", feedback: true }, { id: "SAMPLE-002", name: "Sample Fund" }]);
    expect(d.saved[0]?.crm).toEqual(api.crm);
  });
  it("changes nothing and says so when the CRM does not offer its catalogue yet", async () => {
    const d = deps(api, () => Promise.reject(new CatalogueNotOffered("The CRM does not offer its catalogue yet.")));
    const r = await crmCatalogueRequest("org", d);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: false, notOffered: true });
    expect(d.saved).toEqual([]);
  });
  it("changes nothing when the answer is empty or the CRM fails", async () => {
    const empty = deps(api, () => Promise.resolve([]));
    expect((await crmCatalogueRequest("org", empty)).body["ok"]).toBe(false);
    const failed = deps(api, () => Promise.reject(new ConnectorError("The CRM answered with an error (500). Try again later.")));
    expect((await crmCatalogueRequest("org", failed)).status).toBe(502);
    expect([...empty.saved, ...failed.saved]).toEqual([]);
  });
  it("refuses an organisation with no direct connection", async () => {
    expect((await crmCatalogueRequest("org", deps({ ...defaultConfig(), crm: { kind: "upload" } }, () => Promise.resolve(rows)))).status).toBe(409);
  });
});

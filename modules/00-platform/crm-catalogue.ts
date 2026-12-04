/**
 * crm-catalogue.ts
 *
 * What it does: the "Read the catalogue" request (DECISIONS 481): asks the organisation's CRM for its items through the connection already saved,
 * and keeps them as the organisation's catalogue, in place of uploading the Catalogue items file.
 * Who calls it: api/pickup.ts, as a wrapper round the pick-up, since the host allows only twelve functions. Depends on: the catalogue reader (modules/01c), the catalogue list (modules/01e) and the store.
 * Data flow: POST /api/pickup { action: "crm-catalogue" } -> the CRM's items read -> the cleaned list saved on the organisation's setup -> counts and the list out.
 *
 * Rules:
 * - Rule: it reads no gift, makes no work order and runs no audit, exactly like keeping the catalogue from a file (DECISIONS 450).
 * - Rule: the CRM is the source of the catalogue, so a read replaces a list kept from a file.
 * - Rule: a CRM that does not offer its catalogue yet, or an empty answer, changes nothing and says so in plain words. It is not an error.
 * - Rule: it needs the settings permission, like any upload.
 */

import { CatalogueNotOffered, itemsFromCatalogue, type CatalogueRow } from "../01c-crm-connector/catalogue-reader.js";
import { ConnectorError } from "../01c-crm-connector/reader.js";
import { cleanCatalogue } from "../01e-crm-export-adapter/catalogue-list.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import { json, need, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import type { OrgConfig } from "./store.js";
import { usedConfig } from "./shared-crm.js";

// --- The request (no server needed to test it) ---

export interface CatalogueDeps {
  getConfig: (org: string) => Promise<OrgConfig | null>;
  putConfig: (org: string, c: OrgConfig) => Promise<void>;
  read: (c: OrgConfig) => Promise<CatalogueRow[]> | null; // null: this organisation has no direct connection
}
export type CatalogueReply = { status: number; body: Record<string, unknown> };

export async function crmCatalogueRequest(org: string, d: CatalogueDeps): Promise<CatalogueReply> {
  const config = await d.getConfig(org);
  if (!config) return { status: 404, body: { error: "This organisation has no setup yet." } };
  // Rule (DECISIONS 502): an organisation on the shared connection reads the catalogue through it. The catalogue is the same for every site.
  const used = await usedConfig(d.getConfig, config);
  const reading = used.crm.kind === "api" ? d.read(used) : null;
  if (!reading) return { status: 409, body: { error: "No CRM address is set for this organisation yet." } };
  let rows: CatalogueRow[];
  try { rows = await reading; } catch (e) {
    if (e instanceof CatalogueNotOffered) return { status: 200, body: { ok: false, notOffered: true, message: e.message } };
    return { status: 502, body: { error: e instanceof ConnectorError ? e.message : "The catalogue could not be read. Try again later." } };
  }
  const catalogue = cleanCatalogue(itemsFromCatalogue(rows));
  if (catalogue.length === 0) return { status: 200, body: { ok: false, message: "The CRM answered, but its catalogue has no items. Nothing was changed." } };
  await d.putConfig(org, { ...config, itemCatalogue: catalogue });
  return { status: 200, body: { ok: true, items: catalogue.length, feedback: catalogue.filter((c) => c.feedback === true).length, catalogue } };
}

// --- On the server ---

type Handler = (req: HttpRequest, d: Deps) => Promise<HttpResponse>;

export const withCrmCatalogue = (next: Handler): Handler => async (req, d) => {
  if (req.method !== "POST" || (req.body as { action?: unknown } | undefined)?.action !== "crm-catalogue") return next(req, d);
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const r = await crmCatalogueRequest(a.claims.org, { getConfig: (o) => d.store.getConfig(o), putConfig: (o, c) => d.store.putConfig(o, c), read: (c) => d.connector(c)?.catalogue?.() ?? null });
  return json(r.status, r.body);
};

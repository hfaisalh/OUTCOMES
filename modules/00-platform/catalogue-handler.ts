/**
 * catalogue-handler.ts
 *
 * What it does: lets an organisation keep its catalogue of items on its own, before any gift has arrived (DECISIONS 450), so workflows and benefits can be set up first.
 * Any other upload is passed to handleImport unchanged.
 * Who calls it: api/import.ts. Depends on: handleImport (handlers.ts), the catalogue list (modules/01e) and the store.
 * Data flow: POST /api/import { catalogueOnly: true, catalogue } in; the cleaned catalogue saved on the organisation's settings; a count out.
 *
 * Rules:
 * - Rule: keeping the catalogue reads no gift, makes no work order and runs no audit, so it can never mark a gift as missing.
 * - Rule: it needs the settings permission, like any upload, and an organisation that reads its CRM directly refuses it.
 */

import { cleanCatalogue } from "../01e-crm-export-adapter/catalogue-list.js";
import { handleImport } from "./handlers.js";
import { json, need, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import { defaultConfig } from "./store.js";

export async function handleImportOrCatalogue(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const body = (req.body ?? {}) as { catalogueOnly?: unknown; catalogue?: unknown };
  if (req.method !== "POST" || body.catalogueOnly !== true) return handleImport(req, d);
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const catalogue = cleanCatalogue(body.catalogue);
  if (catalogue.length === 0) return json(400, { error: "The catalogue file has no items." });
  const config = (await d.store.getConfig(a.claims.org)) ?? defaultConfig();
  if (config.crm.kind !== "none" && config.crm.kind !== "upload") return json(409, { error: "This organisation reads its CRM directly, so uploads are not accepted." });
  await d.store.putConfig(a.claims.org, { ...config, crm: { kind: "upload" }, itemCatalogue: catalogue });
  return json(200, { ok: true, items: catalogue.length, feedback: catalogue.filter((c) => c.feedback === true).length });
}

/**
 * crm-connection.ts
 *
 * What it does: checks and applies the two requests about an organisation's direct CRM connection (DECISIONS 467): set it, and try it.
 * Who calls it: api/pickup.ts and api/config.ts, through the two wrappers at the foot of this file. Depends on: store.ts, http.ts and the connector's reader.
 * Data flow: a request body -> the organisation's `crm` setting saved, or a list of checks. A key never passes through here: only the NAME of the server setting that holds it.
 *
 * Rules:
 * - Rule: only an OUTCOMES platform administrator may set a connection. A key on the server belongs to one organisation; if an organisation's own
 *   administrator could name any setting and any address, one organisation could send another's key to a server of its choosing.
 * - Rule: the address must be https. A setting's name must start with CRM_ and hold capitals, digits and underscores only, so no other secret of the server can be named.
 * - Rule: trying a connection saves nothing and returns names and counts only (see testConnection).
 * - Rule: an empty address takes the connection away and puts the organisation back on uploaded files. Its gifts stay.
 * - Rule: the page is told that a direct connection exists. The address and the setting names go to a platform administrator only (an older rule, kept: the CRM setting stays out of what a page receives).
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import type { ConnectionTest } from "../01c-crm-connector/reader.js";
import { json, need, sessionOf, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import type { CrmSetting, OrgConfig } from "./store.js";

// --- Checking what was typed ---

const SETTING_NAME = /^CRM_[A-Z0-9_]{3,60}$/;
export type Cleaned = { setting: CrmSetting } | { error: string };

export function cleanConnection(body: unknown): Cleaned {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = (k: string): string => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  const baseUrl = text("baseUrl").replace(/\/+$/, "");
  if (baseUrl === "") return { setting: { kind: "upload" } };
  let host = "";
  try { const u = new URL(baseUrl); if (u.protocol !== "https:" || u.username !== "" || u.search !== "") throw new Error(); host = u.host; } catch { return { error: "The address must be a full https address, for example https://crm.example.org/api/outcomes/v1." }; }
  if (host === "" || baseUrl.length > 300) return { error: "The address is not one this can use." };
  const tokenEnv = text("tokenEnv"), reportTokenEnv = text("reportTokenEnv");
  if (!SETTING_NAME.test(tokenEnv)) return { error: "The name of the read key's setting must start with CRM_ and use capitals, digits and underscores, for example CRM_READ_MWF." };
  if (reportTokenEnv !== "" && !SETTING_NAME.test(reportTokenEnv)) return { error: "The name of the report-back key's setting must start with CRM_ too, for example CRM_REPORT_MWF. Leave it empty to send nothing back yet." };
  if (reportTokenEnv === tokenEnv) return { error: "The read key and the report-back key are two different keys, so give two different names." };
  return { setting: { kind: "api", baseUrl, tokenEnv, ...(reportTokenEnv ? { reportTokenEnv } : {}) } };
}

// --- What the screen is told about the connection (names only, never a key) ---

export interface ConnectionView { baseUrl: string; tokenEnv: string; reportTokenEnv: string }
export const connectionView = (c: OrgConfig | null | undefined): ConnectionView | undefined =>
  c?.crm.kind === "api" ? { baseUrl: c.crm.baseUrl, tokenEnv: c.crm.tokenEnv, reportTokenEnv: c.crm.reportTokenEnv ?? "" } : undefined;

// --- The two requests ---

export interface ConnectionDeps {
  getConfig: (org: string) => Promise<OrgConfig | null>;
  putConfig: (org: string, c: OrgConfig) => Promise<void>;
  test: (c: OrgConfig) => Promise<ConnectionTest> | null; // null: this organisation has no direct connection
}
export type ConnectionReply = { status: number; body: Record<string, unknown> };

export async function crmConnectionRequest(action: string, body: unknown, who: { org: string; platform: boolean }, d: ConnectionDeps): Promise<ConnectionReply> {
  const config = await d.getConfig(who.org);
  if (!config) return { status: 404, body: { error: "This organisation has no setup yet." } };
  if (action === "crm-connect") {
    if (!who.platform) return { status: 403, body: { error: "Only an OUTCOMES platform administrator can set a CRM connection." } };
    const cleaned = cleanConnection(body);
    if ("error" in cleaned) return { status: 400, body: { error: cleaned.error } };
    await d.putConfig(who.org, { ...config, crm: cleaned.setting });
    return { status: 200, body: { ok: true, connection: connectionView({ ...config, crm: cleaned.setting }) ?? null } };
  }
  const run = d.test(config);
  if (!run) return { status: 409, body: { error: "No CRM address is set for this organisation yet." } };
  return { status: 200, body: { ...(await run) } };
}

// --- On the server: the pick-up's address also takes the two requests, and the setup's answer says whether a connection exists ---
// They wrap the existing handlers, since the host allows only twelve functions and those handlers are already full.

type Handler = (req: HttpRequest, d: Deps) => Promise<HttpResponse>;

export const withCrmConnection = (pickup: Handler): Handler => async (req, d) => {
  const action = req.method === "POST" ? String((req.body as { action?: unknown } | undefined)?.action ?? "") : "";
  if (action !== "crm-connect" && action !== "crm-test") return pickup(req, d);
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const r = await crmConnectionRequest(action, req.body, { org: a.claims.org, platform: a.claims.platform === true }, { getConfig: (o) => d.store.getConfig(o), putConfig: (o, c) => d.store.putConfig(o, c), test: (c) => d.connector(c)?.test?.() ?? null });
  return json(r.status, r.body);
};

export const withCrmView = (config: Handler): Handler => async (req, d) => {
  const res = await config(req, d);
  const who = sessionOf(req, d);
  if (req.method !== "GET" || res.status !== 200 || !who || typeof res.body !== "object" || res.body === null) return res;
  const view = connectionView(await d.store.getConfig(who.org));
  return { ...res, body: { ...res.body, crmDirect: view !== undefined, ...(view && who.platform === true ? { crmConnection: view } : {}) } };
};

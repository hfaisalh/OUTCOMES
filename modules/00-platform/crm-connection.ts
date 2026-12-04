/**
 * crm-connection.ts
 *
 * What it does: checks and applies the two requests about an organisation's direct CRM connection (DECISIONS 467, 468): set it, and try it.
 * Who calls it: api/pickup.ts and api/config.ts, through the two wrappers at the foot of this file. Depends on: store.ts, http.ts, secret-box.ts and the connector's reader.
 * Data flow: the address and the keys a person typed -> the keys locked (secret-box.ts) and saved in the organisation's setup, or a list of checks.
 *
 * Rules:
 * - Rule: a key is typed once, locked before it is saved, and never sent back to any page. The card is told only whether a key is saved.
 * - Rule: an empty key box keeps the key already saved, so the address can be changed without typing the keys again.
 * - Rule: the address must be https, with no name or password in it.
 * - Rule: only an OUTCOMES platform administrator may set a connection (Faisal: "at platform settings for each organisation").
 * - Rule: when the address changes, the next pick-up reads everything again from the start (DECISIONS 474). The date of the last read belonged to the other CRM,
 *   so keeping it would ask the new one only for what changed since, and every older gift would be missed.
 * - Rule: trying a connection saves nothing and returns names and counts only (see testConnection).
 * - Rule: an empty address takes the connection and its keys away and puts the organisation back on uploaded files. Its gifts stay.
 * - Rule: the page is told that a direct connection exists. The address goes to a platform administrator only (an older rule, kept: the CRM setting stays out of what a page receives).
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import type { ConnectionTest } from "../01c-crm-connector/reader.js";
import { json, need, sessionOf, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { seal } from "./secret-box.js";
import type { CrmSetting, OrgConfig } from "./store.js";

// --- Checking what was typed ---

const KEY = /^[\x21-\x7e]{16,600}$/; // a key is one run of ordinary characters, with no spaces
export type Cleaned = { setting: CrmSetting } | { error: string };

/** `had` is the connection already saved. `secret` is what the server locks keys with. */
export function cleanConnection(body: unknown, had: CrmSetting, secret: string): Cleaned {
  const b = (body ?? {}) as Record<string, unknown>;
  const text = (k: string): string => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  const baseUrl = text("baseUrl").replace(/\/+$/, "");
  if (baseUrl === "") return { setting: { kind: "upload" } };
  try { const u = new URL(baseUrl); if (u.protocol !== "https:" || u.username !== "" || u.search !== "" || u.host === "") throw new Error(); } catch { return { error: "The address must be a full https address, for example https://crm.example.org/api/outcomes/v1." }; }
  if (baseUrl.length > 300) return { error: "The address is too long." };
  const before = had.kind === "api" ? had : undefined;
  const token = text("token"), reportToken = text("reportToken");
  for (const [k, label] of [[token, "read key"], [reportToken, "report-back key"]] as const) if (k !== "" && !KEY.test(k)) return { error: `The ${label} does not look like a key: it should be one run of at least 16 characters with no spaces. Copy it again from the CRM.` };
  if (token !== "" && token === reportToken) return { error: "The read key and the report-back key are two different keys. The CRM gives one of each." };
  if (secret === "" && (token !== "" || reportToken !== "")) return { error: "This server cannot lock keys yet: it has no secret to lock them with. Ask whoever set the server up." };
  const tokenSealed = token !== "" ? seal(token, secret) : before?.tokenSealed ?? "";
  // Rule (DECISIONS 482): the report-back key can be taken away on its own, so a key of another CRM (a sandbox's) is never left beside a live address. Reading carries on.
  const dropReport = b["clearReport"] === true && reportToken === "";
  const reportTokenSealed = dropReport ? "" : reportToken !== "" ? seal(reportToken, secret) : before?.reportTokenSealed ?? "";
  if (tokenSealed === "" && !(before?.tokenEnv)) return { error: "Type the read key. Without it OUTCOMES cannot read the CRM." };
  return { setting: { kind: "api", baseUrl, tokenEnv: before?.tokenEnv ?? "", ...(before?.reportTokenEnv && !dropReport ? { reportTokenEnv: before.reportTokenEnv } : {}), ...(tokenSealed ? { tokenSealed } : {}), ...(reportTokenSealed ? { reportTokenSealed } : {}) } };
}

// --- What the screen is told about the connection (never a key, locked or not) ---

export interface ConnectionView { baseUrl: string; hasRead: boolean; hasReport: boolean }
export const connectionView = (c: OrgConfig | null | undefined): ConnectionView | undefined =>
  c?.crm.kind === "api" ? { baseUrl: c.crm.baseUrl, hasRead: !!c.crm.tokenSealed || c.crm.tokenEnv !== "", hasReport: !!c.crm.reportTokenSealed || !!c.crm.reportTokenEnv } : undefined;

// --- The two requests ---

export interface ConnectionDeps {
  getConfig: (org: string) => Promise<OrgConfig | null>;
  putConfig: (org: string, c: OrgConfig) => Promise<void>;
  test: (c: OrgConfig) => Promise<ConnectionTest> | null; // null: this organisation has no direct connection
  secret: string; // what keys are locked with
  forgetLastRead: (org: string) => Promise<void>; // the next pick-up reads the whole feed again
}
export type ConnectionReply = { status: number; body: Record<string, unknown> };

export async function crmConnectionRequest(action: string, body: unknown, who: { org: string; platform: boolean }, d: ConnectionDeps): Promise<ConnectionReply> {
  const config = await d.getConfig(who.org);
  if (!config) return { status: 404, body: { error: "This organisation has no setup yet." } };
  if (action === "crm-connect") {
    if (!who.platform) return { status: 403, body: { error: "Only an OUTCOMES platform administrator can set a CRM connection." } };
    const cleaned = cleanConnection(body, config.crm, d.secret);
    if ("error" in cleaned) return { status: 400, body: { error: cleaned.error } };
    await d.putConfig(who.org, { ...config, crm: cleaned.setting });
    const was = config.crm.kind === "api" ? config.crm.baseUrl : "", now = cleaned.setting.kind === "api" ? cleaned.setting.baseUrl : "";
    if (was !== now) await d.forgetLastRead(who.org);
    return { status: 200, body: { ok: true, movedTo: was !== "" && now !== "" && was !== now, connection: connectionView({ ...config, crm: cleaned.setting }) ?? null } };
  }
  // Rule (DECISIONS 476): Read everything again forgets the last read, so the next pick-up reads the whole feed. Nothing is removed: a gift already
  // saved is the same gift, and what the CRM added to it since (a new column, another website) is filled in.
  if (action === "crm-reread") {
    if (config.crm.kind !== "api") return { status: 409, body: { error: "No CRM address is set for this organisation yet." } };
    await d.forgetLastRead(who.org);
    return { status: 200, body: { ok: true } };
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
  if (action !== "crm-connect" && action !== "crm-test" && action !== "crm-reread") return pickup(req, d);
  const a = need(req, d, P.settings);
  if ("response" in a) return a.response;
  const r = await crmConnectionRequest(action, req.body, { org: a.claims.org, platform: a.claims.platform === true }, { getConfig: (o) => d.store.getConfig(o), putConfig: (o, c) => d.store.putConfig(o, c), test: (c) => d.connector(c)?.test?.() ?? null, secret: d.secrets.keys ?? d.secrets.session, forgetLastRead: async (o) => { const run = await d.store.getRun(o); if (run) await d.store.putRun(o, { ...run, lastSuccessAt: "" }); } });
  return json(r.status, r.body);
};

export const withCrmView = (config: Handler): Handler => async (req, d) => {
  const res = await config(req, d);
  const who = sessionOf(req, d);
  if (req.method !== "GET" || res.status !== 200 || !who || typeof res.body !== "object" || res.body === null) return res;
  const view = connectionView(await d.store.getConfig(who.org));
  return { ...res, body: { ...res.body, crmDirect: view !== undefined, ...(view && who.platform === true ? { crmConnection: view } : {}) } };
};

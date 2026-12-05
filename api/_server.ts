/**
 * _server.ts
 *
 * What it does: builds the server's settings from environment variables and turns Node's request
 * and response into the plain ones in modules/00-platform/handlers.ts. Files in api/ that start
 * with an underscore are not endpoints.
 * Who calls it: api/launch.ts, logout.ts, me.ts, config.ts, work-orders.ts and pickup.ts.
 * Depends on: modules/00-platform and the Neon database driver.
 *
 * Environment variables (set in Vercel, never committed, see docs/SERVER-SETUP.md):
 *   LAUNCH_SECRET   shared with the CRM, signs the launch tokens
 *   SESSION_SECRET  OUTCOMES only, signs the session cookie
 *   CRON_SECRET     lets the scheduled job call /api/pickup
 *   DEMO_LOGIN      set to 1 only on a test server: switches on /api/demo-login (the pretend CRM)
 *   DATABASE_URL    the Postgres database. Without it a memory store is used and nothing is kept
 *   KEYS_SECRET     optional: what CRM keys are locked with in the database. Without it SESSION_SECRET is used (DECISIONS 468)
 */

import { smtpMailerFor } from "../modules/00-platform/mailer.js";
import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { apiReader, apiReporter, ConnectorError, testConnection, type CrmReporter } from "../modules/01c-crm-connector/reader.js";
import { readCatalogue } from "../modules/01c-crm-connector/catalogue-reader.js";
import type { Deps, HttpRequest, HttpResponse } from "../modules/00-platform/handlers.js";
import { refuseCrossSite } from "../modules/00-platform/guard.js";
import { withConflictRetry } from "../modules/00-platform/http.js";
import { renewedSessionCookie } from "../modules/00-platform/session-renew.js";
import { mockFeed } from "../modules/01d-mock-crm/mock-crm.js";
import { pgStore } from "../modules/00-platform/pg-store.js";
import { unseal } from "../modules/00-platform/secret-box.js";
import { sendsOut } from "../modules/20-platform/org-kinds.js";
import { memoryStore, type OrgConfig, type Store } from "../modules/00-platform/store.js";

// One store per running function. The memory store is only for trying things out.
let store: Store | null = null;
function getStore(): { store: Store; kind: Deps["storage"] } {
  const url = process.env["DATABASE_URL"];
  if (!store) {
    if (url) {
      const sql = neon(url);
      store = pgStore((text, params) => sql.query(text, params) as Promise<Record<string, unknown>[]>);
    } else {
      store = memoryStore();
    }
  }
  return { store, kind: url ? "database" : "memory" };
}

// Rule (DECISIONS 468): CRM keys are locked in the database with KEYS_SECRET, or with the session secret when that is not set, so a new server needs no extra step.
const keysSecret = (): string => process.env["KEYS_SECRET"] || process.env["SESSION_SECRET"] || "";

// The connection to an organisation's CRM, from its setup and the token held in the environment.
function connector(config: OrgConfig): ReturnType<Deps["connector"]> {
  // The pretend CRM (Module 1d): new gifts arrive as time passes. It accepts report-back and forgets it.
  if (config.crm.kind === "demo") return { reader: { readFeed: async () => mockFeed(Date.now()) }, reporter: { send: async () => undefined } };
  if (config.crm.kind !== "api") return null; // "upload" and "none" have no connection to read
  // A key typed on the connection card is kept locked in the setup; the older way keeps it under a named server setting.
  const token = config.crm.tokenSealed ? unseal(config.crm.tokenSealed, keysSecret()) : process.env[config.crm.tokenEnv] ?? "";
  const reportToken = config.crm.reportTokenSealed ? unseal(config.crm.reportTokenSealed, keysSecret()) : config.crm.reportTokenEnv ? process.env[config.crm.reportTokenEnv] ?? "" : "";
  const f = fetch as unknown as Parameters<typeof apiReader>[1];
  // Rule (DECISIONS 467): reading and reporting back use two different keys. With no report-back key, nothing is sent back and nothing fails.
  // Rule (DECISIONS 469): nothing leaves a Stage, so it never reports back to its CRM.
  const reporter: CrmReporter = reportToken === "" || !sendsOut(config.orgKind) ? { send: async () => undefined } : apiReporter({ baseUrl: config.crm.baseUrl, token: reportToken }, f);
  if (token === "") {
    const fail = () => Promise.reject(new ConnectorError("The CRM access token is not set on the server."));
    return { reader: { readFeed: fail }, reporter, test: async () => ({ ok: false, checks: [{ name: "The read key is saved", ok: false, detail: "No read key is saved, or it could not be unlocked. Type it on the card again and save." }] }) };
  }
  const cfg = { baseUrl: config.crm.baseUrl, token };
  return {
    reader: apiReader(cfg, f), reporter,
    catalogue: () => readCatalogue(cfg, f, "items"),
    test: async () => {
      const t = await testConnection(cfg, f);
      const report = { name: "Reporting back to the CRM", ok: true, detail: !sendsOut(config.orgKind) ? "This organisation is a Stage, so nothing is sent back until it is made live." : reportToken === "" ? "Not set up: no report-back key is saved, so nothing is sent back yet. Reading still works." : "Ready: the report-back key is saved. It is used only when a delivery status is sent back." };
      return { ok: t.ok, checks: [{ name: "The read key is saved", ok: true, detail: "Found and unlocked." }, ...t.checks, report] };
    },
  };
}

export function deps(): Deps {
  const s = getStore();
  return {
    store: s.store,
    storage: s.kind,
    secrets: { launch: process.env["LAUNCH_SECRET"] ?? "", session: process.env["SESSION_SECRET"] ?? "", cron: process.env["CRON_SECRET"] ?? "", keys: keysSecret() },
    nowMs: () => Date.now(),
    newId: () => randomUUID(),
    connector,
    docStore: { key: (name) => process.env[name], fetch: (url, init) => fetch(url, init) }, // Rule (DECISIONS 520): the document store's key is read from the host by name, never saved
    mailer: (config) => smtpMailerFor(config, process.env), // Rule (DECISIONS 357): the organisation's mail server, with its password from the host
    demoLogin: process.env["DEMO_LOGIN"] === "1",
  };
}

// Reads the request body. JSON is the normal case. A plain HTML form post (the owner sign-in form) is read as fields.
async function readBody(req: IncomingMessage): Promise<unknown> {
  const isForm = String(req.headers["content-type"] ?? "").includes("application/x-www-form-urlencoded");
  const fields = (raw: string) => Object.fromEntries(new URLSearchParams(raw));
  let pre = (req as IncomingMessage & { body?: unknown }).body; // Vercel may already have read it
  if (pre !== undefined) {
    if (Buffer.isBuffer(pre)) pre = pre.toString("utf8");
    return isForm && typeof pre === "string" ? fields(pre) : pre;
  }
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (raw === "") return undefined;
  if (isForm) return fields(raw);
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// Wraps a handler as a Vercel function. A server with no secrets set answers 503 rather than accepting anyone.
export function node(handler: (req: HttpRequest, d: Deps) => Promise<HttpResponse>) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const d = deps();
    const send = (r: HttpResponse) => {
      res.statusCode = r.status;
      for (const [k, v] of Object.entries(r.headers ?? {})) res.setHeader(k, v);
      if (r.body === undefined) return void res.end();
      if (typeof r.body === "string") return void res.end(r.body);
      res.setHeader("content-type", "application/json; charset=utf-8");
      res.setHeader("cache-control", "no-store");
      res.end(JSON.stringify(r.body));
    };
    if (d.secrets.launch === "" || d.secrets.session === "") return send({ status: 503, body: { error: "The server is not set up yet (secrets missing)." } });
    const url = new URL(req.url ?? "/", "http://localhost");
    const request: HttpRequest = {
      method: req.method ?? "GET",
      query: Object.fromEntries(url.searchParams),
      headers: Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : v])),
      body: req.method === "GET" ? undefined : await readBody(req),
    };
    const refused = refuseCrossSite(request); // Rule (DECISIONS 291)
    if (refused) return send(refused);
    try {
      const r = await withConflictRetry(handler, request, d); // a clash with another person's save is retried on the fresh setup (DECISIONS 235)
      // Rule (DECISIONS 413): any request from a signed-in person renews the session, unless the answer sets its own (sign in, sign out, switching).
      const keys = Object.keys(r.headers ?? {}).map((k) => k.toLowerCase());
      const renewed = keys.includes("set-cookie") ? null : renewedSessionCookie(request.headers["cookie"], d.secrets.session, Math.floor(d.nowMs() / 1000));
      send(renewed ? { ...r, headers: { ...r.headers, "set-cookie": renewed } } : r);
    } catch {
      send({ status: 500, body: { error: "Something went wrong on the server. Try again, and tell the developers if it keeps happening." } });
    }
  };
}

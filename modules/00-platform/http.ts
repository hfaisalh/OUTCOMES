/**
 * http.ts
 *
 * What it does: the small shared pieces every endpoint uses (DECISIONS 233): the request and response shapes, the dependencies an endpoint is given, the JSON and text answers, who is signed in, and the check that a person has a permission.
 * Who calls it: handlers.ts and outcomes-handler.ts (and, through them, api/*.ts and the tests). Depends on: launch-token.ts (the session), store.ts (the types), the CRM reader types, and menu.ts permissions in app/.
 * Rule: no session is 401, a session without the permission is 403.
 */

import { areaName, canArea, type AreaId } from "../30-privileges/areas.js";
import { PERMISSIONS as P } from "../../app/menu.js";
import type { ConnectionTest, CrmReader, CrmReporter } from "../01c-crm-connector/reader.js";
import { PARTNER_PERMISSION } from "../13-partner-portal/scope.js";
import { FUNDER_PERMISSION } from "../29-proposals/funder-access.js";
import type { CodeSender } from "../25-report-page/sender.js";
import type { Mailer } from "../27-email/types.js";
import { readCookie, SESSION_COOKIE, verifyToken, type Claims } from "./launch-token.js";
import { ConflictError, type OrgConfig, type Store } from "./store.js";

export interface HttpRequest {
  method: string;
  query: Record<string, string>;
  headers: Record<string, string | undefined>; // lower case names
  body?: unknown;
}
export interface HttpResponse {
  status: number;
  headers?: Record<string, string>;
  body?: unknown; // objects are sent as JSON, strings as text
}

export interface Deps {
  store: Store;
  secrets: { launch: string; session: string; cron: string; keys?: string }; // keys: what CRM keys are locked with in the database (DECISIONS 468)
  nowMs: () => number;
  newId: () => string;
  // The reader and reporter for an organisation's CRM, or null when it has none set up.
  connector: (config: OrgConfig) => { reader: CrmReader; reporter: CrmReporter; test?: () => Promise<ConnectionTest>; catalogue?: () => Promise<Record<string, string>[]> } | null; // test: try the connection, saving nothing (DECISIONS 467). catalogue: read the CRM's items (DECISIONS 481)
  storage: "database" | "memory"; // shown to staff, so nobody trusts the memory version with real work
  fetch?: (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; json(): Promise<unknown> }>; // the place search reaches the internet through this; tests pass a fake
  docStore?: { key: (name: string) => string | undefined; fetch: (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> }; // the host side of the document store (DECISIONS 520): the key by name, and the way out to the store. Tests pass a fake
  mailer?: (config: OrgConfig) => Mailer | null; // the organisation's mail server, or null when its sending is off or its password is not on the host (DECISIONS 357). Tests pass a fake
  codeSender?: CodeSender; // emails a one-time code for the hosted report page (DECISIONS 355). Absent until real email is wired: the page then says codes by email are not switched on
  demoLogin: boolean; // true only where the test sign-in is switched on (DEMO_LOGIN=1). Never for a live organisation
}

export const json = (status: number, body: unknown, headers: Record<string, string> = {}): HttpResponse => ({ status, body, headers });
export const text = (status: number, body: string): HttpResponse => ({ status, body, headers: { "content-type": "text/plain; charset=utf-8" } });
export const nowSeconds = (d: Deps) => Math.floor(d.nowMs() / 1000);

// The signed-in person, from the session cookie, or null.
export function sessionOf(req: HttpRequest, d: Deps): Claims | null {
  const v = verifyToken(d.secrets.session, readCookie(req.headers["cookie"], SESSION_COOKIE), "session", nowSeconds(d));
  return v.ok ? v.claims : null;
}

// Rule (DECISIONS 379): the reads the Dashboard needs are also open to a person who may only see dashboards, who is then sent trimmed records (dashboard-view.ts).
export function needView(req: HttpRequest, d: Deps): { claims: Claims; dashboardOnly: boolean } | { response: HttpResponse } {
  const full = need(req, d, P.viewWorkOrders);
  if (!("response" in full)) return { claims: full.claims, dashboardOnly: false };
  const dash = need(req, d, P.dashboards);
  return "response" in dash ? full : { claims: dash.claims, dashboardOnly: true };
}

// Rule (DECISIONS 433, 435): a change needs Edit of the area of the work it belongs to, and one that removes a record needs Delete. An older sign-in with the broad "map frameworks" permission edits and deletes in every area (areas.ts).
export function needEdit(req: HttpRequest, d: Deps, area: AreaId, level: "edit" | "delete" = "edit"): { claims: Claims } | { response: HttpResponse } {
  const a = need(req, d, P.mapFrameworks);
  if ("response" in a || canArea(a.claims.perms, area, level)) return a;
  return { response: json(403, { error: `Your role does not let you ${level === "delete" ? "delete in" : "change"} ${areaName(area)}. Ask your administrator.` }) };
}

// Rule: no session is 401, a session without the permission is 403.
export function need(req: HttpRequest, d: Deps, perm: string): { claims: Claims } | { response: HttpResponse } {
  const claims = sessionOf(req, d);
  if (!claims) return { response: json(401, { error: "Please open AMAL Platform from the CRM to sign in." }) };
  if (!claims.perms.includes(P.access) || !claims.perms.includes(perm)) return { response: json(403, { error: "Your CRM role does not allow this." }) };
  // Rule (DECISIONS 338): a person given a temporary password may only choose their own until they have.
  if (claims.mustChange === true) return { response: json(403, { error: "Choose your own password first." }) };
  // Rule (DECISIONS 336): a platform administrator in the platform console is not inside any organisation, so no organisation's data or settings can be reached from there. Open an organisation first.
  if (claims.org === "_platform") return { response: json(403, { error: "Open an organisation first: the platform console holds no organisation data." }) };
  // Rule (DECISIONS 249): a partner's sign-in reaches the partner's own endpoint only, whatever permissions its token lists. Staff never hold the partner permission.
  if (claims.partner !== undefined && perm !== PARTNER_PERMISSION) return { response: json(403, { error: "This is not open to a partner sign-in." }) };
  // Rule (DECISIONS 417): a funder's sign-in reaches the funder's own endpoint only. Staff never hold a funder permission.
  if (claims.funder !== undefined && !perm.startsWith(FUNDER_PERMISSION)) return { response: json(403, { error: "This is not open to a funder sign-in." }) };
  if (perm.startsWith(FUNDER_PERMISSION) && claims.funder === undefined) return { response: json(403, { error: "This is for a funder's sign-in." }) };
  if (perm === PARTNER_PERMISSION && claims.partner === undefined) return { response: json(403, { error: "This is for a partner's sign-in." }) };
  return { claims };
}

// Rule (DECISIONS 235): if someone saved the setup between this request reading it and writing it, the whole request is run again on the fresh setup (up to 3 times), so the person never sees it. Only after that is it refused with 409.
export async function withConflictRetry(handler: (req: HttpRequest, d: Deps) => Promise<HttpResponse>, req: HttpRequest, d: Deps): Promise<HttpResponse> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await handler(req, d);
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      if (attempt >= 3) return json(409, { error: e.message });
    }
  }
}

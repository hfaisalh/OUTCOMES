/**
 * report-cookie.ts
 *
 * What it does: the small signed cookie that remembers, for an hour, that a donor got into a report (DECISIONS 355). One kind is for a password (it opens that one report), one for a code (it opens that donor's reports). It is not a sign-in: it gives no access to anything but the report pages.
 * Who calls it: the report handler (report-handler.ts) and the tests. Depends on: Node's crypto and launch-token.ts (readCookie).
 * Data flow: the server's secret, who it is for and the time in; a cookie value, or a yes or no, out.
 *
 * Rules:
 * - Rule: the cookie holds only an expiry and a signature. What it opens (which report, which donor) is not in it; the server works that out and the signature covers it, so a cookie for one report cannot open another.
 * - Rule: it is HttpOnly, Secure and SameSite=Strict, scoped to the organisation's report paths, and lasts one hour. The link itself never expires; the donor types the password or code again after the hour.
 * - Rule: the signature is checked in constant time.
 */

import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const GRANT_SECONDS = 3600;
export type GrantKind = "p" | "c"; // password (one report) or code (one donor)

const mac = (secret: string, kind: GrantKind, org: string, bind: string, exp: number): string => createHmac("sha256", secret).update(`report|${kind}|${org}|${bind}|${exp}`).digest("base64url");

export const grantValue = (secret: string, kind: GrantKind, org: string, bind: string, nowSec: number): string => { const exp = nowSec + GRANT_SECONDS; return `${exp}.${mac(secret, kind, org, bind, exp)}`; };

export function grantOk(secret: string, value: string | undefined, kind: GrantKind, org: string, bind: string, nowSec: number): boolean {
  const [expText = "", sig = ""] = (value ?? "").split(".");
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp <= nowSec || sig === "") return false;
  const good = Buffer.from(mac(secret, kind, org, bind, exp)), given = Buffer.from(sig);
  return good.length === given.length && timingSafeEqual(good, given);
}

export const cookieName = (kind: GrantKind, token: string): string => (kind === "c" ? "rp_c" : `rp_p_${createHash("sha256").update(token).digest("hex").slice(0, 8)}`);
export const setCookie = (name: string, value: string, org: string): string => `${name}=${value}; Path=/r/${org}/; Max-Age=${GRANT_SECONDS}; HttpOnly; Secure; SameSite=Strict`;

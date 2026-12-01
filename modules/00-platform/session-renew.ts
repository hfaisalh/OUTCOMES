/**
 * session-renew.ts
 *
 * What it does: keeps a working person signed in (DECISIONS 413). Every request made with a valid session gives back the same session with a new end time, one hour (SESSION_SECONDS) from now, so a person is signed out only after an hour with no activity, never in the middle of work.
 * Who calls it: api/_server.ts, after each request is answered. Depends on: launch-token.ts. Pure: the cookie header, the secret and the time in; the new cookie, or nothing, out.
 *
 * Rules:
 * - Rule: only a session that is still valid is renewed. An ended one stays ended, and nothing else in it changes (who, organisation, permissions, when they signed in).
 * - Rule: renewed at most once a minute, so a page that sends several requests at once signs one cookie, not many.
 * - Rule: a response that sets its own session cookie (sign in, sign out, switching organisation or partner view) is left alone; the caller checks that.
 */

import { readCookie, sessionCookie, SESSION_COOKIE, SESSION_SECONDS, signToken, verifyToken } from "./launch-token.js";

const RENEW_AFTER_SECONDS = 60;

export function renewedSessionCookie(cookieHeader: string | undefined, secret: string, nowSeconds: number): string | null {
  const v = verifyToken(secret, readCookie(cookieHeader, SESSION_COOKIE), "session", nowSeconds);
  if (!v.ok) return null;
  if (v.claims.exp - nowSeconds > SESSION_SECONDS - RENEW_AFTER_SECONDS) return null; // renewed less than a minute ago
  return sessionCookie(signToken(secret, { ...v.claims, exp: nowSeconds + SESSION_SECONDS }), SESSION_SECONDS);
}

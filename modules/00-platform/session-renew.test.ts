/**
 * session-renew.test.ts
 *
 * What it does: examples of a session staying alive while the person works and ending after an hour with no activity (DECISIONS 413).
 * Who calls it: npm test. Depends on: session-renew.ts and launch-token.ts. Invented people only.
 */

import { describe, expect, it } from "vitest";
import { SESSION_COOKIE, SESSION_SECONDS, signToken, verifyToken, type Claims } from "./launch-token.js";
import { renewedSessionCookie } from "./session-renew.js";

const SECRET = "test-secret";
const T0 = 1_800_000_000;
const claims: Claims = { typ: "session", jti: "s1", sub: "login-sample@example.org", name: "Sample Person", org: "sample-org", perms: ["access"], iat: T0, exp: T0 + SESSION_SECONDS };
const header = (c: Claims) => `${SESSION_COOKIE}=${signToken(SECRET, c)}`;
const valueOf = (cookie: string) => cookie.split(";")[0]!.slice(SESSION_COOKIE.length + 1);

describe("renewing the session while the person works", () => {
  it("gives a session in use a new hour from now, keeping who, where and what they may do", () => {
    const now = T0 + 50 * 60; // 50 minutes in: the old rule would sign out in 10
    const cookie = renewedSessionCookie(header(claims), SECRET, now)!;
    expect(cookie).toContain(`Max-Age=${SESSION_SECONDS}`);
    const v = verifyToken(SECRET, valueOf(cookie), "session", now);
    expect(v.ok && v.claims).toEqual({ ...claims, exp: now + SESSION_SECONDS });
  });
  it("keeps a person signed in past the first hour as long as they keep working", () => {
    let c = claims;
    for (let minute = 30; minute <= 240; minute += 30) {
      const now = T0 + minute * 60;
      const v = verifyToken(SECRET, valueOf(renewedSessionCookie(header(c), SECRET, now)!), "session", now);
      expect(v.ok).toBe(true);
      if (v.ok) c = v.claims;
    }
  });
  it("does not renew a session that has already ended through inactivity", () => {
    expect(renewedSessionCookie(header(claims), SECRET, T0 + SESSION_SECONDS + 1)).toBeNull();
  });
  it("signs at most one new cookie a minute", () => {
    expect(renewedSessionCookie(header(claims), SECRET, T0 + 30)).toBeNull();
  });
  it("ignores a missing or forged cookie", () => {
    expect(renewedSessionCookie(undefined, SECRET, T0)).toBeNull();
    expect(renewedSessionCookie(header(claims), "another-secret", T0 + 600)).toBeNull();
  });
});

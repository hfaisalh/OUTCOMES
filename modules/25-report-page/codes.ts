/**
 * codes.ts
 *
 * What it does: the one-time code a donor is emailed to open a report (DECISIONS 355): make one, check one. A code works for ten minutes, for five tries, and once.
 * Who calls it: the server's report handler and the tests. Depends on: access.ts and types.ts. Pure: how a code is hashed and how digits are drawn are passed in, so the tests use their own and the server uses a keyed hash.
 * Data flow: a message's ReportAccess, a time and the helpers in; the new ReportAccess and a verdict out.
 *
 * Rules:
 * - Rule: a code is six digits. Only a keyed hash of it is kept, never the code itself, so the saved setup never holds a code that still works.
 * - Rule: a code expires ten minutes after it was made, allows five tries, and is gone after the first right one. Asking for a new code replaces the old one.
 * - Rule: a wrong code is a wrong try for the lock (access.ts), the same as a wrong password.
 */

import { accessOf, addAccess, sameSecret } from "./access.js";
import { CODE_MINUTES, type ReportAccess } from "./types.js";

export const CODE_TRIES = 5;
export type CodeVerdict = "ok" | "wrong" | "expired" | "none" | "used-up";

export function issueCode(a: ReportAccess | undefined, nowMs: number, code: string, hash: (code: string) => string): ReportAccess {
  const at = new Date(nowMs).toISOString();
  const cur = accessOf(a);
  return addAccess({ ...cur, code: { hash: hash(code), expiresAt: new Date(nowMs + CODE_MINUTES * 60_000).toISOString(), tries: 0 } }, "code-sent", at);
}

export function checkCode(a: ReportAccess | undefined, nowMs: number, given: string, hash: (code: string) => string): { access: ReportAccess; verdict: CodeVerdict } {
  const cur = accessOf(a), at = new Date(nowMs).toISOString();
  const c = cur.code;
  if (!c) return { access: cur, verdict: "none" };
  if (nowMs >= Date.parse(c.expiresAt)) return { access: { ...cur, code: undefined }, verdict: "expired" };
  if (c.tries >= CODE_TRIES) return { access: { ...cur, code: undefined }, verdict: "used-up" };
  if (sameSecret(hash(given.trim()), c.hash)) { const { code: _gone, ...rest } = addAccess(cur, "opened", at); return { access: rest, verdict: "ok" }; }
  return { access: addAccess({ ...cur, code: { ...c, tries: c.tries + 1 } }, "wrong", at), verdict: "wrong" };
}

// Six digits from random bytes, every digit as likely as another.
export function newCode(random: (n: number) => Uint8Array): string {
  let s = "";
  while (s.length < 6) for (const b of random(12)) if (s.length < 6 && b < 250) s += String(b % 10);
  return s;
}

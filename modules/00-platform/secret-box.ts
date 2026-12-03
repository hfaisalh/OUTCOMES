/**
 * secret-box.ts
 *
 * What it does: locks and unlocks a small secret (an organisation's CRM key) so it can be kept in the database without being readable there (DECISIONS 468).
 * Who calls it: crm-connection.ts (to lock what a person typed) and api/_server.ts (to unlock it for a call to the CRM).
 * Depends on: Node's own crypto. Pure: the same inputs unlock to the same text; locking uses a fresh random number each time.
 *
 * Rules:
 * - Rule: AES-256-GCM, with a key made from the server's own secret (HKDF, SHA-256). The server's secret never leaves the server's settings.
 * - Rule: a locked value that was changed, or locked with another secret, does not unlock: it gives "", never a wrong key.
 * - Rule: what is locked is text "v1.<random>.<check>.<locked>", so the way of locking can change later without losing old values.
 */

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const b64 = (b: Buffer): string => b.toString("base64url");
const keyOf = (secret: string): Buffer => Buffer.from(hkdfSync("sha256", secret, "outcomes", "crm-connection-keys", 32));

/** Locks `plain` with the server's secret. "" when there is no secret to lock with. */
export function seal(plain: string, secret: string): string {
  if (secret === "" || plain === "") return "";
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const locked = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1.${b64(iv)}.${b64(c.getAuthTag())}.${b64(locked)}`;
}

/** Unlocks what `seal` made. "" when it cannot be unlocked. */
export function unseal(sealed: string, secret: string): string {
  const [version, iv, tag, locked] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !locked || secret === "") return "";
  try {
    const d = createDecipheriv("aes-256-gcm", keyOf(secret), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(locked, "base64url")), d.final()]).toString("utf8");
  } catch { return ""; }
}

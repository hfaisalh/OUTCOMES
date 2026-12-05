/**
 * google-drive.ts
 *
 * What it does: the Google Drive kind of document store (DECISIONS 520): signs in as the service account whose key is on the host, and tests that the shared drive and the master folder can be reached and written to. Filing a document comes with the next step (DOC2).
 * Who calls it: the server (modules/00-platform/doc-store-host.ts), with the key from the host. The tests pass a fake fetch and an invented key. Depends on: node:crypto to sign, and fetch.
 * Data flow: the settings and the key in -> a short-lived access token from Google -> a read of the drive and the folder -> a result in words.
 *
 * Rules:
 * - Rule: the key and the access token never leave this file: they are not returned, not logged and not put in a message.
 * - Rule: the test only reads. It changes nothing in the drive.
 * - Rule: what Google says when it refuses is turned into words a person can act on (not shared with the service account, not a shared drive, folder in the bin).
 * - Rule: it works on a shared drive only. A service account has no storage of its own, so a personal drive would refuse the files.
 */

import { createSign } from "node:crypto";
import type { DocStoreSettings, StoreTest } from "./settings.js";

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
export interface Key { client_email: string; private_key: string; token_uri?: string }
const b64 = (s: string | Buffer): string => Buffer.from(s).toString("base64url");
export const DRIVE = "https://www.googleapis.com/drive/v3";
const SCOPE = "https://www.googleapis.com/auth/drive";

// The key as the host holds it: the JSON Google gives for a service account.
export function readKey(raw: string | undefined): Key | null {
  try { const k = JSON.parse(raw ?? "") as Partial<Key>; return typeof k.client_email === "string" && typeof k.private_key === "string" && k.private_key.includes("PRIVATE KEY") ? (k as Key) : null; } catch { return null; }
}
// The address of the service account, to tell an administrator which account to add to the drive. It is not a secret.
export const accountOf = (raw: string | undefined): string => readKey(raw)?.client_email ?? "";

export async function tokenFor(key: Key, fetchFn: Fetch, nowSeconds: number): Promise<string | null> {
  const aud = key.token_uri ?? "https://oauth2.googleapis.com/token";
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT" })), claim = b64(JSON.stringify({ iss: key.client_email, scope: SCOPE, aud, iat: nowSeconds, exp: nowSeconds + 600 }));
  let signature = "";
  try { signature = createSign("RSA-SHA256").update(`${head}.${claim}`).sign(key.private_key).toString("base64url"); } catch { return null; }
  const r = await fetchFn(aud, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${head}.${claim}.${signature}` });
  if (!r.ok) return null;
  const t = (await r.json()) as { access_token?: unknown };
  return typeof t.access_token === "string" ? t.access_token : null;
}

export async function testGoogleDrive(s: DocStoreSettings, rawKey: string | undefined, fetchFn: Fetch, nowSeconds: number): Promise<StoreTest> {
  const key = readKey(rawKey);
  if (!key) return { ok: false, message: `The key is not on the host under the name ${s.secretName}, or it is not the JSON key of a service account.` };
  if (s.driveId === "") return { ok: false, message: "Give the shared drive first." };
  let token: string | null = null;
  try { token = await tokenFor(key, fetchFn, nowSeconds); } catch { token = null; }
  if (!token) return { ok: false, message: "Google did not accept the key. Check that the service account still exists and that its key was copied whole." };
  const get = async (path: string): Promise<{ status: number; body: Record<string, unknown> }> => { const r = await fetchFn(`${DRIVE}/${path}`, { headers: { authorization: `Bearer ${token}` } }); return { status: r.status, body: ((await r.json().catch(() => ({}))) ?? {}) as Record<string, unknown> }; };
  try {
    const d = await get(`drives/${encodeURIComponent(s.driveId)}?fields=${encodeURIComponent("id,name,capabilities(canAddChildren)")}`);
    if (d.status === 404 || d.status === 403) return { ok: false, message: `The shared drive was not found, or ${key.client_email} has not been added to it. Add that address to the shared drive as a Content manager. A folder in a personal drive will not work.` };
    if (d.status !== 200) return { ok: false, message: `Google answered ${d.status} for the shared drive. Check that the Google Drive API is switched on for the service account's project.` };
    const driveName = String(d.body["name"] ?? "");
    if ((d.body["capabilities"] as { canAddChildren?: boolean } | undefined)?.canAddChildren === false) return { ok: false, message: `${key.client_email} can read the shared drive "${driveName}" but cannot add files. Make it a Content manager.` };
    if (s.folderId === "") return { ok: true, message: `Connected. Documents will be filed at the top of the shared drive "${driveName}".`, drive: driveName };
    const f = await get(`files/${encodeURIComponent(s.folderId)}?supportsAllDrives=true&fields=${encodeURIComponent("id,name,mimeType,driveId,trashed,capabilities(canAddChildren)")}`);
    if (f.status !== 200) return { ok: false, message: "The master folder was not found in that shared drive. Check its ID." };
    if (f.body["mimeType"] !== "application/vnd.google-apps.folder") return { ok: false, message: "The master folder's ID is a file, not a folder." };
    if (f.body["driveId"] !== s.driveId) return { ok: false, message: "The master folder is not inside that shared drive." };
    if (f.body["trashed"] === true) return { ok: false, message: "The master folder is in the bin. Restore it, or choose another." };
    if ((f.body["capabilities"] as { canAddChildren?: boolean } | undefined)?.canAddChildren === false) return { ok: false, message: "The service account cannot add files to the master folder." };
    return { ok: true, message: `Connected. Documents will be filed in "${String(f.body["name"] ?? "")}" in the shared drive "${driveName}".`, drive: driveName, folder: String(f.body["name"] ?? "") };
  } catch { return { ok: false, message: "Google could not be reached. Try again in a moment." }; }
}

/**
 * google-drive-files.ts
 *
 * What it does: files one document in a Google shared drive (DECISIONS 520, 521): finds or makes each folder of its path, uploads the file under its given name, and moves the version it replaces into Superseded.
 * Who calls it: the server (modules/00-platform/outcomes/doc-upload.ts), with the key from the host. The tests pass a pretend Google. Depends on: google-drive.ts (the sign-in) and fetch.
 * Data flow: the settings, the key, the folder path, the file's name, kind and contents in -> folders found or made -> the file uploaded -> its ID and link out.
 *
 * Rules:
 * - Rule: a folder is looked for by its name inside its parent before one is made, so the same structure is never made twice.
 * - Rule: the key and the access token never leave these files. What Google says when it refuses is turned into plain words.
 * - Rule: the file that was current is moved, never deleted.
 */

import { DRIVE, readKey, tokenFor, type Fetch } from "./google-drive.js";
import { SUPERSEDED } from "./filing.js";
import type { DocStoreSettings } from "./settings.js";

const FOLDER = "application/vnd.google-apps.folder";
export interface Filed { id: string; link: string; name: string }
export interface ToFile { path: string[]; name: string; mime: string; base64: string; replaces?: string } // replaces: the ID of the file this version takes over from

export async function fileInGoogleDrive(s: DocStoreSettings, rawKey: string | undefined, fetchFn: Fetch, nowSeconds: number, doc: ToFile): Promise<{ value: Filed } | { error: string }> {
  const key = readKey(rawKey);
  if (!key) return { error: "The document store's key is not on the host. Set it up under Data, Document store." };
  let token: string | null = null;
  try { token = await tokenFor(key, fetchFn, nowSeconds); } catch { token = null; }
  if (!token) return { error: "Google did not accept the document store's key." };
  const auth = { authorization: `Bearer ${token}` };
  const json = async (r: { json: () => Promise<unknown> }): Promise<Record<string, unknown>> => ((await r.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  try {
    // --- Find or make each folder of the path ---
    const folderIn = async (parent: string, name: string): Promise<string | null> => {
      const q = `name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and '${parent}' in parents and mimeType = '${FOLDER}' and trashed = false`;
      const found = await fetchFn(`${DRIVE}/files?q=${encodeURIComponent(q)}&corpora=drive&driveId=${encodeURIComponent(s.driveId)}&includeItemsFromAllDrives=true&supportsAllDrives=true&fields=${encodeURIComponent("files(id)")}`, { headers: auth });
      if (!found.ok) return null;
      const first = ((await json(found))["files"] as { id?: string }[] | undefined)?.[0]?.id;
      if (first) return first;
      const made = await fetchFn(`${DRIVE}/files?supportsAllDrives=true&fields=id`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) });
      return made.ok ? String((await json(made))["id"] ?? "") || null : null;
    };
    let parent = s.folderId || s.driveId;
    for (const name of doc.path) { const next = await folderIn(parent, name); if (!next) return { error: `The folder "${name}" could not be found or made in the document store. Test the connection under Data, Document store.` }; parent = next; }
    // --- Upload the file, in one request: its facts, then its contents ---
    const edge = `outcomes-${nowSeconds}-${doc.name.length}`;
    const body = `--${edge}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: doc.name, parents: [parent] })}\r\n--${edge}\r\ncontent-type: ${doc.mime}\r\ncontent-transfer-encoding: base64\r\n\r\n${doc.base64}\r\n--${edge}--`;
    const up = await fetchFn(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=${encodeURIComponent("id,name,webViewLink")}`, { method: "POST", headers: { ...auth, "content-type": `multipart/related; boundary=${edge}` }, body });
    if (!up.ok) return { error: `The document store did not take the file (Google answered ${up.status}). Nothing was changed.` };
    const made = await json(up), id = String(made["id"] ?? "");
    if (id === "") return { error: "The document store did not confirm the file. Nothing was changed." };
    // --- Move the version it replaces into Superseded, beside it ---
    if (doc.replaces && doc.replaces !== id) {
      const old = await fetchFn(`${DRIVE}/files/${encodeURIComponent(doc.replaces)}?supportsAllDrives=true&fields=parents`, { headers: auth });
      const from = old.ok ? (((await json(old))["parents"] as string[] | undefined) ?? []).join(",") : "";
      const bin = from ? await folderIn(parent, SUPERSEDED) : null;
      if (from && bin) await fetchFn(`${DRIVE}/files/${encodeURIComponent(doc.replaces)}?supportsAllDrives=true&addParents=${encodeURIComponent(bin)}&removeParents=${encodeURIComponent(from)}&fields=id`, { method: "PATCH", headers: { ...auth, "content-type": "application/json" }, body: "{}" });
    }
    return { value: { id, link: String(made["webViewLink"] ?? `https://drive.google.com/file/d/${id}/view`), name: String(made["name"] ?? doc.name) } };
  } catch { return { error: "The document store could not be reached. Try again in a moment." }; }
}

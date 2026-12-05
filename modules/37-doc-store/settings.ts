/**
 * settings.ts
 *
 * What it does: the settings of an organisation's document store (DECISIONS 520): which kind it is (Google Drive first), the shared drive and master folder OUTCOMES files into, and the name of the host setting that holds the connection's key. The key itself is never kept here.
 * Who calls it: the server (modules/00-platform/outcomes/doc-store.ts), the connector (google-drive.ts) and the Document store page in Data. Depends on: nothing. Pure: what a person typed in; clean settings, or the reason they are refused, out.
 *
 * Rules:
 * - Rule: the key of the connection lives on the host, under a name. OUTCOMES stores the name only, and never shows or logs the key.
 * - Rule: a drive or folder is given by its ID. A whole address pasted from the browser is accepted, and the ID is taken from it.
 * - Rule: the store is built so another kind can be added (DECISIONS 520). A kind that is not known is refused.
 */

export type StoreKind = "google-drive";
export const STORE_KINDS: { id: StoreKind; label: string; what: string }[] = [{ id: "google-drive", label: "Google Drive (a shared drive)", what: "A shared drive of your Google Workspace. Amal Platform files documents into it through a service account your administrator adds to that drive." }];

export interface DocStoreSettings { enabled: boolean; kind: StoreKind; driveId: string; folderId: string; secretName: string }
export const emptyDocStore = (): DocStoreSettings => ({ enabled: false, kind: "google-drive", driveId: "", folderId: "", secretName: "DOC_STORE_KEY" });

// The ID inside what a person pasted: a bare ID, or the address of a drive or folder.
export function idFrom(raw: unknown): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  const m = /\/(?:folders|drive\/u\/\d+\/folders|drive\/folders)\/([A-Za-z0-9_-]{6,})/.exec(s) ?? /[?&]id=([A-Za-z0-9_-]{6,})/.exec(s);
  return m ? (m[1] as string) : s;
}
const ID = /^[A-Za-z0-9_-]{6,120}$/;
// Rule: the name must start with DOC_STORE, so this setting can never be pointed at another secret of the host.
const SECRET_NAME = /^DOC_STORE[A-Z0-9_]{0,50}$/;

export function cleanDocStore(body: Record<string, unknown>, before: DocStoreSettings): { value: DocStoreSettings } | { error: string } {
  const kind = typeof body["kind"] === "string" ? body["kind"] : before.kind;
  if (!STORE_KINDS.some((k) => k.id === kind)) return { error: "That kind of document store is not known." };
  const driveId = "driveId" in body ? idFrom(body["driveId"]) : before.driveId;
  const folderId = "folderId" in body ? idFrom(body["folderId"]) : before.folderId;
  const secretName = typeof body["secretName"] === "string" ? body["secretName"].trim() : before.secretName;
  const enabled = typeof body["enabled"] === "boolean" ? body["enabled"] : before.enabled;
  if (driveId !== "" && !ID.test(driveId)) return { error: "The shared drive is given by its ID (the last part of its address), with no spaces." };
  if (folderId !== "" && !ID.test(folderId)) return { error: "The master folder is given by its ID (the last part of its address), with no spaces." };
  if (!SECRET_NAME.test(secretName)) return { error: "The name of the host setting starts with DOC_STORE and holds capital letters, digits and underscores only, such as DOC_STORE_KEY." };
  if (enabled && driveId === "") return { error: "Give the shared drive before switching the document store on." };
  return { value: { enabled, kind: kind as StoreKind, driveId, folderId, secretName } };
}

// What the page is told about the host: only whether the key is there. Never the key.
export interface DocStoreHost { secretFound: boolean; account: string } // account: the service account's address, so an administrator knows which address to add to the drive. It is not a secret
// The result of a test, in words.
export interface StoreTest { ok: boolean; message: string; drive?: string; folder?: string }

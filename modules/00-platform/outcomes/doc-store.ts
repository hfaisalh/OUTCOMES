/**
 * doc-store.ts
 *
 * What it does: the server side of the document store's settings (DECISIONS 520). Answers: store-save (the kind, the shared drive, the master folder and the name of the host setting that holds the key) and store-test (can the store be reached and written to).
 * Who calls it: the action table (table.ts), through outcomes-handler.ts, which has checked the person may edit Setup; outcomes-handler.ts also adds docStoreView to every answer. Depends on: context.ts, modules/37-doc-store and the host side in Deps (the key by name, the way out).
 * Data flow: what was typed in -> clean settings saved with the setup. For a test: the settings and the key from the host -> the connector -> a result in words.
 *
 * Rules:
 * - Rule: the key is read from the host only at the moment of a test, and is never saved, returned or logged. The page is told only whether it is there, and the service account's address.
 * - Rule: a save and a test are written to the change log, without the key.
 */

import { accountOf, testGoogleDrive } from "../../37-doc-store/google-drive.js";
import { cleanDocStore, emptyDocStore, type DocStoreHost, type DocStoreSettings } from "../../37-doc-store/settings.js";
import type { Deps, HttpResponse } from "../http.js";
import type { OrgConfig } from "../store.js";
import type { OutCtx } from "./context.js";

// What every answer carries about the store: its settings, and what the host holds for it.
export function docStoreView(d: Deps, config: OrgConfig): { settings: DocStoreSettings; host: DocStoreHost } {
  const settings = config.docStore ?? emptyDocStore();
  const raw = d.docStore?.key(settings.secretName);
  return { settings, host: { secretFound: !!raw, account: accountOf(raw) } };
}

export async function docStoreAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, config, b, at, a, fail, save, reply } = c;
  const log = async (action: string, record: Record<string, unknown>): Promise<void> => { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "docStore", key: "", change: "added", record }]); } catch (e) { console.error("change log not written", e); } };
  if (b["action"] === "store-save") {
    const r = cleanDocStore(b, config.docStore ?? emptyDocStore());
    if ("error" in r) return fail(r.error);
    const next = { ...config, docStore: r.value };
    await save(next);
    config.docStore = r.value;
    await log("store-save", { kind: r.value.kind, enabled: r.value.enabled, drive: r.value.driveId !== "", folder: r.value.folderId !== "" });
    return reply({ docStore: docStoreView(d, next), docStoreNote: { ok: true, message: r.value.enabled ? "Saved. The document store is switched on." : "Saved. The document store is off." } });
  }
  const s = config.docStore ?? emptyDocStore();
  if (!d.docStore) return fail("The document store cannot be reached from here.");
  const result = await testGoogleDrive(s, d.docStore.key(s.secretName), d.docStore.fetch, Math.floor(d.nowMs() / 1000));
  await log("store-test", { ok: result.ok });
  return reply({ docStoreNote: result });
}

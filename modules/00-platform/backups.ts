/**
 * backups.ts
 *
 * What it does: backups of everything an organisation holds (DECISIONS 470): one every night for every organisation, and one whenever
 * an administrator presses Back up now. Lists them for the Organisation page.
 * Who calls it: api/pickup.ts, as a wrapper round the pick-up (the host allows only twelve functions, and the nightly job already calls that address).
 * Depends on: store.ts, http.ts. The copying itself is in the store, so it is one statement in the database.
 *
 * Rules:
 * - Rule: the last KEEP.auto nightly backups and the last KEEP.manual hand-made ones are kept. Older ones are removed as new ones arrive.
 * - Rule: a backup is taken and listed by a person who may change settings. Its contents never go to a page: a list shows when, why, by whom and how big.
 * - Rule: the nightly backup runs after the pick-up, for every organisation, whether or not that organisation's pick-up worked. One that fails is reported and the others still run.
 * - Rule: putting a backup back replaces what is there now, so it is done by a platform operator on purpose (scripts/db-restore-all.mjs), not from a screen.
 * - Rule: a person may make a few by hand, not hundreds: at most one a minute.
 */

import { PERMISSIONS as P } from "../../app/menu.js";
import { json, need, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { PLATFORM_ORG } from "./logins.js";
import type { BackupInfo } from "./store.js";

// --- Rules ---

export const KEEP = { auto: 7, manual: 5 };
const MINUTE = 60_000;
/** May a person make another by hand now? Not within a minute of the last hand-made one. */
export const tooSoon = (list: BackupInfo[], nowMs: number): boolean => list.some((b) => b.kind === "manual" && nowMs - Date.parse(b.at) < MINUTE);

// --- On the server ---

type Handler = (req: HttpRequest, d: Deps) => Promise<HttpResponse>;

export const withBackups = (pickup: Handler): Handler => async (req, d) => {
  const action = req.method === "POST" ? String((req.body as { action?: unknown } | undefined)?.action ?? "") : "";
  if (action === "backup-now" || action === "backup-list") {
    const a = need(req, d, P.settings);
    if ("response" in a) return a.response;
    const org = a.claims.org;
    if (action === "backup-now") {
      if (tooSoon(await d.store.listBackups(org), d.nowMs())) return json(429, { error: "A backup was made less than a minute ago. It is in the list." });
      const made = await d.store.addBackup(org, new Date(d.nowMs()).toISOString(), "manual", a.claims.name, KEEP);
      if (!made) return json(404, { error: "This organisation has nothing to back up yet." });
    }
    return json(200, { backups: await d.store.listBackups(org), keep: KEEP });
  }
  const res = await pickup(req, d);
  // The scheduled job is the GET that the pick-up accepted. Then every organisation is backed up.
  if (req.method !== "GET" || res.status !== 200) return res;
  const backups: { org: string; ok: boolean }[] = [];
  for (const org of (await d.store.listOrgs()).filter((o) => o !== PLATFORM_ORG)) {
    const ok = await d.store.addBackup(org, new Date(d.nowMs()).toISOString(), "auto", "Nightly backup", KEEP).then((b) => b !== null, () => false);
    backups.push({ org, ok });
  }
  return { ...res, body: { ...(res.body as Record<string, unknown>), backups } };
};

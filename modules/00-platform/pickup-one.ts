/**
 * pickup-one.ts
 *
 * What it does: runs the pick-up for one organisation: finds its connection to the CRM, reads it and makes the work orders.
 * Who calls it: handlers.ts, for the Run pickup button and for the scheduled job, which runs it for every organisation in turn.
 * Depends on: the organisation's connector (given by the server), the shared connection rule (shared-crm.ts) and the pick-up itself (pickup.ts).
 * Data flow: the organisation's code in -> its saved setup -> the connection to use -> runPickup -> a short result for the screen or the job's log.
 */

import type { Deps } from "./http.js";
import { PLATFORM_ORG } from "./logins.js";
import { runPickup } from "./pickup.js";
import { sharedBlock, usedConfig } from "./shared-crm.js";

export async function pickupOne(org: string, d: Deps) {
  const config = await d.store.getConfig(org);
  // Rule (DECISIONS 502): an internal organisation on the shared connection reads through it, and only with its site lock set. Until then nothing is read, and the reason is said.
  if (config?.crm.kind === "shared") {
    const why = sharedBlock(config, await d.store.getConfig(PLATFORM_ORG));
    if (why !== "") return { org, ok: false, error: why, skipped: why };
  }
  const link = config ? d.connector(await usedConfig((o) => d.store.getConfig(o), config)) : null;
  if (!link) return { org, skipped: "No CRM is connected for this organisation." };
  const run = await runPickup(org, { store: d.store, reader: link.reader, reporter: link.reporter, nowIso: new Date(d.nowMs()).toISOString() });
  return { org, ok: run.ok, error: run.error, created: run.created, rerouted: run.rerouted };
}

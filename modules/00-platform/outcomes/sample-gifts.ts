/**
 * sample-gifts.ts
 *
 * What it does: gives a sandbox its invented gifts before the sample setup is built from them (DECISIONS 374), so nobody has to upload files: it adds the standard workflows that are missing, puts each sample item in one, and picks up the sample world's gifts.
 * Who calls it: outcomes-handler.ts, before a "sample-load" request is handled. Depends on: the sample world, the CRM export adapter, the pick-up and the workflow rules.
 * Data flow: the organisation in; its saved setup and work orders gain the sample items and gifts. Nothing already saved is replaced.
 *
 * Rules:
 * - Rule: only in a sandbox (an organisation marked test), and only when it holds no sample gift yet, so pressing the button twice never doubles them.
 * - Rule: it is not a complete read of any dates, so a gift loaded by hand is never reported as gone.
 */

import { rowsReader } from "../../01c-crm-connector/reader.js";
import { adaptFiles } from "../../01e-crm-export-adapter/export-adapter.js";
import { setupOf, type OrgConfig } from "../store.js";
import { addStarterWorkflows, assignToWorkflow, linkStarterTypes, suggestWorkflowFor } from "../../02-project-rules/workflows.js";
import { starterOutcomeTypes } from "../../05-outcomes/outcome-types.js";
import { asRecords, sampleWorldTables } from "../../07-beneficiaries/sample-world.js";
import type { Deps } from "../http.js";
import { runPickup } from "../pickup.js";

export const isSampleGift = (w: { supporterName?: string }): boolean => (w.supporterName ?? "").startsWith("Sample Supporter");

export async function seedSampleGifts(d: Deps, org: string, config: OrgConfig): Promise<void> {
  if (config.orgKind !== "test" || (await d.store.listWorkOrders(org)).some(isSampleGift)) return;
  const now = new Date(d.nowMs()).toISOString();
  const tables = sampleWorldTables(now.slice(0, 10));
  const read = adaptFiles([asRecords(tables.lines), asRecords(tables.catalogue), asRecords(tables.plans)]);

  // The workflows: the standard ones that are missing, then each sample item that has none, chosen from its name.
  const added = addStarterWorkflows(config.frameworks ?? [], config.outcomeTypes ?? starterOutcomeTypes());
  const ids = added.frameworks.map((f) => f.id);
  let setup = { ...setupOf(config), frameworks: added.frameworks };
  for (const [id, name] of new Map(read.rows.map((r) => [r["item_id"] ?? "", r["item_name"] ?? ""]))) {
    const workflow = setup.itemFramework[id] ? "" : suggestWorkflowFor(name, ids);
    if (workflow !== "") setup = assignToWorkflow(setup, id, workflow).value;
  }
  await d.store.putConfig(org, { ...config, categories: setup.categories, itemMap: setup.itemMap, itemFramework: setup.itemFramework, frameworks: setup.frameworks, outcomeTypes: linkStarterTypes(added.types, ids), usesFrameworks: true, crm: config.crm.kind === "none" ? { kind: "upload" } : config.crm });
  // Rule (DECISIONS 464, roadmap ENV2): two one-off sample gifts are held by a rep, not banked yet, so the icon and the Money line can be seen in a sandbox. They count as received like any other.
  const held = new Set(read.rows.filter((r) => (r["is_recurring"] ?? "") !== "1").slice(0, 2).map((r) => r["line_id"]));
  // Rule (DECISIONS 504): the sample has two reps, each with a contact ID, so the Reps card on Organisation fills by itself: a field rep who holds two gifts, and a call centre rep who entered three more.
  const called = new Set(read.rows.filter((r) => !held.has(r["line_id"])).slice(3, 6).map((r) => r["line_id"]));
  const rows = read.rows.map((r) => (held.has(r["line_id"]) ? { ...r, held_by_rep: "1", rep_id: "SAMPLE-C-101", rep_name: "Sample Rep A" } : called.has(r["line_id"]) ? { ...r, rep_id: "SAMPLE-C-102", rep_name: "Sample Rep B (call centre)" } : r));
  await runPickup(org, { store: d.store, reader: rowsReader(rows), reporter: { send: async () => undefined }, nowIso: now, complete: false, source: "Sample data", newId: d.newId });
}

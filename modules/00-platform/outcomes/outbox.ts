/**
 * outbox.ts
 *
 * What it does: the server side of the communications outbox (obx-*): build the instructions that are due, download them as a file, mark some sent or failed, apply a results file, remove a queued one and set the page addresses (DECISIONS 352). Nothing is sent. Answers: obx-build, obx-export, obx-mark, obx-results, obx-remove, obx-settings.
 * Who calls it: the action table (table.ts) through outcomes-handler.ts, and the daily run (run-automation.ts) with obx-build. Depends on: context.ts and modules/23-outbox/request.ts, which holds all the rules.
 * Data flow: the request and the shared state (ctx.S) in; the outbox saved with the setup and the whole picture out, with a note of what was done (and the file, for a download).
 *
 * Rules:
 * - Rule: the change needs the permission to map frameworks, which outcomes-handler.ts already requires of every change. A partner never reaches it.
 * - Rule (DECISIONS 332): while the feature "Communications outbox" is off the server refuses every request here.
 * - Rule (DECISIONS 355): the donor's email is read only to fill the email column of a download, and only when the organisation keeps donor email; switching that off forgets every kept address. A password is hashed here with the scheme the accounts use; the hash and the plain password never go back to the page.
 * - Rule: revoking or reissuing a link is logged in the change log with a count and never a secret.
 * - Rule (DECISIONS 514): approving messages, or withdrawing an approval, is logged with who and how many.
 * - Rule: a download writes one line in the change log (how many, which mode and format, who) and never the report links.
 */

import { payRulesOf } from "../../04b-commitments/pay-rules.js";
import { featureOn } from "../../20-platform/features.js";
import type { SavedFeatures } from "../../02-project-rules/kind-features.js";
import { batchSizeOf } from "../../08-assignment/batches.js";
import { reportFieldsOf } from "../../22-templates/report-fields.js";
import type { GatherInput } from "../../23-outbox/facts.js";
import { applyOutboxRequest, type World } from "../../23-outbox/request.js";
import { randomToken } from "../../23-outbox/token.js";
import { newPassword } from "../../25-report-page/words.js";
import { hashPassword } from "../logins.js";
import type { WorkOrder } from "../../01c-crm-connector/work-orders.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- What the pure rules read ---
export function gatherOf(c: Pick<OutCtx, "S" | "config" | "fw" | "behind" | "todayStr">, workOrders: WorkOrder[]): GatherInput {
  const { S, config } = c;
  return {
    today: c.todayStr, workOrders, assignments: S.assignments.records, allocations: S.allocations.records, progress: S.progress.records, frameworks: c.fw, outcomeTypes: S.outcomeTypes,
    behind: c.behind, partners: S.projects, giftProjects: S.giftProjects, beneficiaries: S.beneficiaries.records, enrolments: S.enrolments.records,
    ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}), batchSize: (id) => batchSizeOf(S.projects.find((x) => x.id === id)),
  };
}

// --- The world the outbox rules run in ---
export async function worldOf(c: OutCtx): Promise<World> {
  const { d, org, config, S } = c;
  return {
    box: S.outbox, everyGift: payRulesOf(S.payRules).stallGifts, gather: gatherOf(c, await d.store.listWorkOrders(org)), library: S.templates.records, graceDays: S.graceDays, renewalDays: S.renewalDays, orgName: config.orgName ?? "",
    extras: reportFieldsOf(S.outcomeTypes, (config.kindFeatures ?? {}) as SavedFeatures), newToken: randomToken,
    org, newPassword, hash: hashPassword, ...(S.outbox.settings.keepDonorEmail === true ? { emails: config.donorEmails ?? {} } : {}),
  };
}

// --- outboxAction ---
export async function outboxAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, b, at, S, fail, save, reply } = c;
  if (!featureOn(config.features, "outbox")) return fail("The communications outbox is not switched on for this organisation.");
  const r = applyOutboxRequest(await worldOf(c), b, a.claims.name, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  const keptBefore = S.outbox.settings.keepDonorEmail === true;
  S.outbox = r.box;
  const forgetEmails = keptBefore && S.outbox.settings.keepDonorEmail !== true; // Rule: switching "Keep donor email" off forgets every kept address
  if (r.progress) S.progress = { records: r.progress };
  if (r.file) { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action: "obx-export", section: "outbox", key: "", change: "added", record: { downloaded: r.exported, mode: b["mode"] === "ready" ? "ready" : "fields", format: b["format"] === "json" ? "json" : "csv" } }]); } catch (e) { console.error("change log not written", e); } }
  if (r.logged) { try { await d.store.addChanges(org, [{ at, by: a.claims.name, action: r.logged.action, section: "outbox", key: r.logged.key, change: "added", record: r.logged.action.startsWith("obx-approve") ? { messages: r.logged.count } : { links: r.logged.count } }]); } catch (e) { console.error("change log not written", e); } }
  const { donorEmails: _kept, ...rest } = config;
  await save({ ...(forgetEmails ? rest : config), outbox: S.outbox, progress: S.progress });
  return reply({ outboxNote: r.note, ...(r.file ? { outboxFile: r.file } : {}) });
}

/**
 * outbox.ts
 *
 * What it does: the server side of the communications outbox (obx-*): build the instructions that are due, download them as a file, mark some sent or failed, apply a results file, remove a queued one and set the page addresses (DECISIONS 352). Nothing is sent. Answers: obx-build, obx-export, obx-mark, obx-results, obx-remove, obx-settings.
 * Who calls it: the action table (table.ts) through outcomes-handler.ts, and the daily run (run-automation.ts) with obx-build. Depends on: context.ts, the pure rules in modules/23-outbox and modules/22-templates, and the Progress rules.
 * Data flow: the request and the shared state (ctx.S) in; the outbox saved with the setup and the whole picture out, with a note of what was done (and the file, for a download).
 *
 * Rules:
 * - Rule: the change needs the permission to map frameworks, which outcomes-handler.ts already requires of every change. A partner never reaches it.
 * - Rule (DECISIONS 332): while the feature "Communications outbox" is off the server refuses every request here.
 * - Rule: the donor's email is never read or written here.
 * - Rule: a download writes one line in the change log (how many, which mode and format, who) and never the report links.
 * - Rule: when a progress report becomes sent, the Report step is taken once through the Progress request, if it is the gift's next step in the round (progress-link.ts).
 */

import { featureOn } from "../../20-platform/features.js";
import type { SavedFeatures } from "../../02-project-rules/kind-features.js";
import { batchSizeOf } from "../../08-assignment/batches.js";
import { sharedFor } from "../../09-allocation/shared-work.js";
import { progressContext } from "../../12-progress/context.js";
import { applyProgressAction } from "../../12-progress/progress.js";
import { reportFieldsOf } from "../../22-templates/report-fields.js";
import { buildInstructions } from "../../23-outbox/build.js";
import { frameworkIdOf, gatherFacts, type GatherInput } from "../../23-outbox/facts.js";
import { exportFile, type Format, type Mode } from "../../23-outbox/file.js";
import { addInstructions, applyOutboxAction, markExported } from "../../23-outbox/outbox.js";
import { reportStepKeys } from "../../23-outbox/progress-link.js";
import { applyResults, MAX_RESULT_ROWS, type ResultRow } from "../../23-outbox/results.js";
import { randomToken } from "../../23-outbox/token.js";
import type { Instruction } from "../../23-outbox/types.js";
import type { WorkOrder } from "../../01c-crm-connector/work-orders.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- What the pure rules read ---
function gatherOf(c: OutCtx, workOrders: WorkOrder[]): GatherInput {
  const { S, config } = c;
  return {
    today: c.todayStr, workOrders, assignments: S.assignments.records, allocations: S.allocations.records, progress: S.progress.records, frameworks: c.fw, outcomeTypes: S.outcomeTypes,
    behind: c.behind, partners: S.projects, giftProjects: S.giftProjects, beneficiaries: S.beneficiaries.records, enrolments: S.enrolments.records,
    ...(config.itemUnits ? { itemUnits: config.itemUnits } : {}), batchSize: (id) => batchSizeOf(S.projects.find((x) => x.id === id)),
  };
}

// --- Recording the Report step of the gifts whose report was just sent ---
function recordReports(c: OutCtx, workOrders: WorkOrder[], nowSent: Instruction[]): number {
  const { S } = c;
  const input = gatherOf(c, workOrders);
  const keys = reportStepKeys(nowSent, gatherFacts(input));
  let taken = 0;
  for (const key of keys) {
    const frameworkOf = (k: string): string => frameworkIdOf(k, workOrders);
    const shared = sharedFor({ allocations: S.allocations.records, frameworks: c.fw, frameworkOf, ...(c.config.itemUnits ? { itemUnits: c.config.itemUnits } : {}) });
    const ctx = progressContext({ shared, assignments: S.assignments.records, allocations: S.allocations.records, frameworkOf, frameworks: c.fw, sizeOf: input.batchSize, today: c.todayStr });
    const r = applyProgressAction(ctx, S.progress, { action: "prg-next", key }, c.a.claims.name, c.at);
    if (r && "value" in r) { S.progress = r.value; taken++; }
  }
  return taken;
}

const rowsOf = (v: unknown): ResultRow[] => (Array.isArray(v) ? v.slice(0, MAX_RESULT_ROWS).flatMap((r) => (r && typeof r === "object" && typeof (r as ResultRow).id === "string" && ((r as ResultRow).status === "sent" || (r as ResultRow).status === "failed") ? [{ id: (r as ResultRow).id, status: (r as ResultRow).status, sentAt: String((r as ResultRow).sentAt ?? ""), note: String((r as ResultRow).note ?? "").slice(0, 300) }] : [])) : []);

// --- outboxAction ---
export async function outboxAction(c: OutCtx): Promise<HttpResponse> {
  const { d, org, a, config, b, at, S, fail, save, reply } = c;
  if (!featureOn(config.features, "outbox")) return fail("The communications outbox is not switched on for this organisation.");
  const action = String(b["action"] ?? "");
  const done = async (note: Record<string, unknown>, extra: Record<string, unknown> = {}): Promise<HttpResponse> => { await save({ ...config, outbox: S.outbox, progress: S.progress }); return reply({ outboxNote: note, ...extra }); };

  if (action === "obx-build") {
    const settings = { ...S.outbox.settings, organisation: S.outbox.settings.organisation || config.orgName || "" };
    const wos = await d.store.listWorkOrders(org);
    const extras = reportFieldsOf(S.outcomeTypes, (config.kindFeatures ?? {}) as SavedFeatures);
    const r = buildInstructions({ ...gatherOf(c, wos), library: S.templates.records, settings, graceDays: S.graceDays, renewalDays: S.renewalDays, nowIso: at, newToken: randomToken, extras }, S.outbox.records);
    const added = addInstructions(S.outbox, r.fresh, at);
    S.outbox = added.value;
    return done({ message: added.added === 0 ? "Nothing new is due." : `${added.added} message${added.added === 1 ? "" : "s"} made.`, skipped: r.skipped });
  }

  if (action === "obx-export") {
    const format: Format = b["format"] === "json" ? "json" : "csv", mode: Mode = b["mode"] === "ready" ? "ready" : "fields";
    const want = Array.isArray(b["ids"]) ? new Set((b["ids"] as unknown[]).filter((x): x is string => typeof x === "string")) : null;
    const rows = S.outbox.records.filter((i) => (want ? want.has(i.id) : i.status === "queued"));
    if (rows.length === 0) return fail(want ? "Choose at least one message." : "There is nothing queued to download.");
    const file = exportFile({ rows, format, mode, library: S.templates.records, extras: reportFieldsOf(S.outcomeTypes, (config.kindFeatures ?? {}) as SavedFeatures), at });
    S.outbox = markExported(S.outbox, rows.map((i) => i.id), at);
    try { await d.store.addChanges(org, [{ at, by: a.claims.name, action, section: "outbox", key: "", change: "added", record: { downloaded: rows.length, mode, format } }]); } catch (e) { console.error("change log not written", e); }
    return done({ message: `${rows.length} message${rows.length === 1 ? "" : "s"} in the file.`, problems: file.problems }, { outboxFile: file });
  }

  if (action === "obx-results" || action === "obx-mark") {
    const before = new Map(S.outbox.records.map((i) => [i.id, i.status]));
    let message = "", unknown: string[] = [];
    if (action === "obx-results") {
      const rows = rowsOf(b["rows"]);
      if (rows.length === 0) return fail("The file has no rows with a status of sent or failed.");
      const r = applyResults(S.outbox, rows, at);
      S.outbox = r.value; message = r.message; unknown = r.unknown;
    } else {
      const r = applyOutboxAction(S.outbox, b, at);
      if (!r) return fail("That request is not understood.");
      if ("error" in r) return fail(r.error);
      S.outbox = r.value; message = r.message;
    }
    const nowSent = S.outbox.records.filter((i) => i.status === "sent" && before.get(i.id) !== "sent");
    const taken = nowSent.some((i) => i.kind === "report") ? recordReports(c, await d.store.listWorkOrders(org), nowSent) : 0;
    return done({ message: taken > 0 ? `${message} The Report step was recorded for ${taken} gift${taken === 1 ? "" : "s"}.` : message, unknown });
  }

  const r = applyOutboxAction(S.outbox, b, at);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.outbox = r.value;
  return done({ message: r.message });
}

/**
 * review-report-tab.ts
 *
 * What it does: the Donor report tab of the review window (DECISIONS 360): the report the donor will be sent for this gift, drawn from the workflow's report template with today's facts, and a list of the parts of it that are empty, so a reviewer sees whether it is adequate before marking the work reviewed.
 * Who calls it: app/allocation/progress-window.ts. Depends on: the outbox's reading of a gift (modules/23-outbox/facts.ts and values.ts), the template rules (modules/22-templates) and the email frame (app/templates/templates-frame.ts). Pure: a View and a gift key in, a tab out, or null when there is nothing to show.
 * Data flow: the same facts and the same merge the Communications page uses, on every draw, so the preview is what the message will say. Nothing is saved or sent.
 *
 * Rules:
 * - Rule: there is no tab when the organisation has no report templates, or the workflow has none for the report, so a reviewer is never asked to read a report that cannot be drawn.
 * - Rule: the empty parts are the fields the template uses that have no value now (a date not yet taken, a photo OUTCOMES does not hold). The password and the link are not counted, because they are made when the message is.
 */

import { batchSizeOf } from "../../modules/08-assignment/batches";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { FIELDS } from "../../modules/22-templates/fields";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import { escapeHtml, renderTemplate } from "../../modules/22-templates/render";
import { resolveTemplates } from "../../modules/22-templates/resolve";
import { knownOf } from "../../modules/22-templates/validate";
import { gatherFacts } from "../../modules/23-outbox/facts";
import { mergeFor } from "../../modules/23-outbox/values";
import { frameHeight } from "../templates/templates-frame";
import type { View } from "../shared/pages";

const NOT_COUNTED = new Set(["report_password", "report_link", "organisation"]);

export function reviewReport(v: View, key: string): { html: string } | null {
  const library = v.templates?.records ?? [];
  if (library.length === 0) return null;
  const today = v.today ?? new Date().toISOString().slice(0, 10);
  const facts = gatherFacts({
    today, workOrders: v.workOrders, assignments: v.assignments?.records ?? [], allocations: v.allocations?.records ?? [], progress: v.progress?.records ?? [], frameworks: v.frameworks ?? [], outcomeTypes: v.outcomeTypes ?? [],
    behind: v.behind ?? {}, partners: v.projects ?? [], giftProjects: v.giftProjects ?? [], beneficiaries: v.beneficiaries?.records ?? [], enrolments: v.enrolments?.records ?? [], ...(v.itemUnits ? { itemUnits: v.itemUnits } : {}), batchSize: (id) => batchSizeOf((v.projects ?? []).find((x) => x.id === id)),
  }).find((f) => f.key === key);
  const template = facts?.workflow ? resolveTemplates(facts.workflow, library, facts.type).report.template : null;
  if (!facts || !template) return null;
  const settings = v.outbox?.settings ?? { baseUrl: "", givingUrl: "", organisation: "" };
  const { values, flags } = mergeFor(facts, { settings: { ...settings, organisation: settings.organisation || "Your organisation" }, graceDays: v.graceDays ?? 15, renewalDays: v.renewalDays ?? 60, reportLink: "#", kind: "report", round: facts.progress.round ?? 1, sendDate: today });
  const extras = reportFieldsOf(v.outcomeTypes ?? [], (v.kindFeatures ?? {}) as SavedFeatures);
  const body = renderTemplate(template.html, knownOf(extras), { values, flags }).text;
  const used = [...template.html.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((m) => m[1] as string);
  const empty = [...new Set(used)].filter((id) => !NOT_COUNTED.has(id) && (values[id] ?? "") === "").map((id) => FIELDS.find((f) => f.id === id)?.label ?? extras.find((f) => f.id === id)?.label ?? id);
  const doc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f2f4f8">${body}`;
  const gaps = empty.length === 0 ? `<div class="note" role="status">Every part of this report has something to say.</div>` : `<div class="note warnnote" role="status"><b>Empty in this report:</b> ${empty.map(escapeHtml).join(", ")}. If the donor should see these, the work is not ready: reject it and say what is missing.</div>`;
  return { html: `<section class="gw-card"><h3>The report the donor will receive</h3><p class="muted">Drawn from the template <b>${escapeHtml(template.name)}</b> with what is known today. The donor also gets a private link to it.</p>${gaps}
    <div class="tp-frame-wrap" tabindex="0" role="region" aria-label="The donor report"><iframe class="tp-frame desktop" style="height:${frameHeight(body, "desktop")}px" title="The donor report for this gift" sandbox="" srcdoc="${escapeHtml(doc)}"></iframe></div></section>` };
}

/**
 * reports-tab.ts
 *
 * What it does: draws the Reports tab of a project's window (DECISIONS 532): a choice between the period report of a month and the completion report, the report itself as a document, and for a completion report the box where the actual cost is given.
 * Who calls it: app/projects/project-form.ts. Depends on: modules/41-project-reports (the two reports and their shape), and esc. Pure: values in, HTML out.
 * Data flow: what the report is built from, the kind and month chosen and the saved actual cost -> HTML. The buttons (data-rp) are handled in app/windows/project-report-events.ts.
 *
 * Rules:
 * - Rule: the report is read here and copied or printed from here. Nothing in it is typed, except the actual cost.
 * - Rule: an update is shown as typed, so its direction follows its language (dir="auto").
 * - Rule: a person whose role does not show costs sees the completion report without the actual cost box.
 */

import { completionReport, type Completion } from "../../modules/41-project-reports/completion-report";
import { periodReport } from "../../modules/41-project-reports/period-report";
import { isMonth, type Report, type ReportInput, type ReportSection, type ReportTable } from "../../modules/41-project-reports/report";
import type { Evidence } from "../../modules/42-evidence/evidence";
import { esc } from "../shared/pages";
import { evidenceStrip } from "./evidence-strip";

export interface ReportsTabData { input: ReportInput; kind: "period" | "completion"; month: string; completion?: Completion; canSeeCosts: boolean; currency: string; error: string; note: string; evidence?: Evidence; projectId?: string; folderLink?: string }

// The report the tab shows, also used by the Copy button.
export const reportOf = (d: Pick<ReportsTabData, "input" | "kind" | "month" | "completion">): Report => (d.kind === "completion" ? completionReport(d.input, d.completion) : periodReport(d.input, isMonth(d.month) ? d.month : d.input.today.slice(0, 7)));

// --- The parts of a report ---
const tableHtml = (t: ReportTable): string => `<div class="twrap"><table class="rp-table"><thead><tr>${t.head.map((h, i) => `<th${t.numeric.includes(i) ? ' class="num"' : ""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => `<td${t.numeric.includes(i) ? ' class="num"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const sectionHtml = (s: ReportSection): string => `<section><h3>${esc(s.heading)}</h3>
    ${s.facts?.length ? `<dl class="rp-facts">${s.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd dir="auto">${esc(v)}</dd></div>`).join("")}</dl>` : ""}
    ${(s.tables ?? []).map(tableHtml).join("")}
    ${s.lines?.length ? `<ul class="rp-lines">${s.lines.map((l) => `<li dir="auto">${esc(l)}</li>`).join("")}</ul>` : ""}
    ${s.none ? `<p class="muted">${esc(s.none)}</p>` : ""}</section>`;
export const reportHtml = (r: Report): string => `<article class="rp-doc" id="rp-doc"><h2>${esc(r.title)}</h2><p class="muted">${esc(r.subtitle)}</p>${r.sections.map(sectionHtml).join("")}</article>`;

// --- The tab ---
export function reportsTabHtml(d: ReportsTabData): string {
  const month = isMonth(d.month) ? d.month : d.input.today.slice(0, 7);
  const pick = (id: "period" | "completion", label: string): string => `<button type="button" role="tab" aria-selected="${d.kind === id}" class="${d.kind === id ? "on" : ""}" data-rp="kind" data-kind="${id}">${label}</button>`;
  const c = d.completion;
  const cost = d.kind !== "completion" || !d.canSeeCosts ? "" : `<section class="dy-add rp-noprint" aria-label="Actual cost"><div class="rp-cost">
      <label class="pf-field"><span>Actual cost</span><input id="rp-actual" type="number" inputmode="decimal" min="0" step="0.01" value="${c ? c.actual : ""}" placeholder="The partner's or finance team's figure"></label>
      <label class="pf-field"><span>Currency</span><input id="rp-currency" maxlength="3" value="${esc(c?.currency ?? d.currency)}" placeholder="PKR" autocomplete="off" style="text-transform:uppercase"></label>
      <label class="pf-field rp-wide"><span>Note (optional)</span><input id="rp-note" maxlength="500" value="${esc(c?.note ?? "")}" placeholder="Where the figure comes from" autocomplete="off" dir="auto"></label>
      <button type="button" data-rp="cost">Save actual cost</button></div>
      <p class="muted">This is the one figure of the report a person gives. It is set against the approved value above, in the same currency.</p></section>`;
  return `<div class="pf-body dy rp">
    <div class="rp-bar rp-noprint"><nav class="tabs us-tabs" role="tablist" aria-label="Which report">${pick("period", "Period report")}${pick("completion", "Completion report")}</nav>
      ${d.kind === "period" ? `<label class="rp-month"><span>Month</span><input type="month" id="rp-month" value="${esc(month)}" max="${esc(d.input.today.slice(0, 7))}"></label>` : ""}
      <span class="rp-acts"><span id="rp-note-said" class="muted" role="status">${esc(d.note)}</span><span id="rp-error" class="pf-error" role="alert">${esc(d.error)}</span><button type="button" data-rp="copy">Copy as text</button><button type="button" class="primary" data-rp="print">Print or save as PDF</button></span></div>
    ${d.evidence && d.projectId ? evidenceStrip(d.evidence, d.projectId, d.folderLink) : ""}
    ${cost}
    ${reportHtml(reportOf({ ...d, month }))}
  </div>`;
}

/**
 * audit-page.ts
 *
 * What it does: draws the Audit page: what each import found compared with what was saved (DECISIONS 21, 43).
 * Who calls it: app/draw/page-body.ts and the tests. Depends on: the files it imports. Pure: it takes a View and returns HTML.
 */

import type { AuditRecord } from "../../modules/01f-batch-audit/audit";
import { shortDate, shortDateTime } from "../shared/dates";
import { esc, metric } from "../shared/pages";
import type { View } from "../shared/pages";

const kindWord: Record<string, string> = { added: "New", changed: "Changed", moved: "Moved to another item", no_longer_needs_feedback: "No longer needs feedback", removed: "No longer in the CRM" };

// The batch audit (DECISIONS 21, 43): what each import found compared with what was saved. It only reports.
export function auditPage(v: View): string {
  const audits = v.audits ?? [];
  const latest = audits[0];
  const row = (a: AuditRecord) => `<tr><td>${esc(shortDateTime(a.at))}</td><td>${esc(a.source)}</td><td>${a.lines}</td>
    <td>${a.coverage.from ? esc(shortDate(a.coverage.from)) + " to " + esc(shortDate(a.coverage.to)) : ""}</td>
    <td>${a.counts.added}</td><td>${a.counts.changed}</td><td>${a.counts.moved}</td><td>${a.counts.no_longer_needs_feedback}</td><td>${a.complete ? a.counts.removed : "not judged"}</td></tr>`;
  return `
    <h1>Audit</h1>
    <p class="sub">Every import is compared with what is already saved, line by line. The audit only reports. Nothing is changed or deleted by it.</p>
    ${v.live ? "" : `<div class="empty">Sign in as the owner to keep an audit history.</div>`}
    ${latest ? `<div class="metrics">${metric(latest.counts.added, "New lines")}${metric(latest.counts.changed + latest.counts.moved, "Changed or moved", latest.counts.changed + latest.counts.moved ? "warn" : "")}${metric(latest.counts.no_longer_needs_feedback, "No longer need feedback")}${metric(latest.complete ? latest.counts.removed : 0, "No longer in the CRM", latest.counts.removed ? "warn" : "")}</div>` : ""}
    <div class="card"><h2>Imports</h2>${audits.length === 0 ? `<div class="empty">No imports yet.</div>` : `<table><thead><tr><th>When</th><th>Source</th><th>Lines</th><th>Dates covered</th><th>New</th><th>Changed</th><th>Moved</th><th>Not flagged</th><th>Removed</th></tr></thead><tbody>${audits.map(row).join("")}</tbody></table>`}</div>
    ${latest && latest.findings.length ? `<div class="card"><h2>Latest import: to look at</h2><p class="muted">Work orders already made were kept. A person decides what to do with each.</p><table><tbody>${latest.findings.slice(0, 100).map((f) => `<tr><td>${esc(f.key)}</td><td><span class="pill review">${esc(kindWord[f.kind] ?? f.kind)}</span></td><td>${esc(f.message)}</td></tr>`).join("")}</tbody></table>${latest.findings.length > 100 ? `<p class="muted">Showing 100 of ${latest.findings.length}.</p>` : ""}</div>` : ""}`;
}

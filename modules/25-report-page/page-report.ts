/**
 * page-report.ts
 *
 * What it does: the report itself as the donor sees it (DECISIONS 355): the message of the gift, drawn from the current records so it never goes out of date, the phases with their dates, and the donor's other reports when they proved who they are by a code. The Download as PDF button opens the browser's print dialog.
 * Who calls it: the server's report handler and the tests. Depends on: page-shell.ts and render.ts for escaping. Pure.
 * Data flow: the model of the report in; a complete HTML page out.
 *
 * Rules:
 * - Rule (privacy): a report shows what the template shows (the donor's name as the CRM gives it, the benefit, the beneficiary's first name and the details switched on "In the donor report") and the phases. Never a surname, a place, a contact or ID detail, a password, an address.
 * - Rule: the message is the template of the message merged with today's facts, so a corrected detail shows here even if the email was sent before it was corrected. The email stays the record of what was sent.
 * - Rule: a generated PDF file is a later option. Today the button uses the browser's own print and Save as PDF, with a print layout that drops everything but the report.
 */

import { escapeHtml } from "../22-templates/render.js";
import { shell, withPrint } from "./page-shell.js";

export interface PhaseLine { label: string; state: "done" | "due" | "later"; when: string }
export interface OtherReport { title: string; date: string; href: string }
export interface ReportModel { org: string; title: string; bodyHtml: string; styles: string; phases: PhaseLine[]; others: OtherReport[] }

// The inside of an email, ready to sit in a page: its body and its style blocks, without the document around them.
export function splitMail(html: string): { body: string; styles: string } {
  const styles = [...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)].map((m) => m[0]).join("");
  const inner = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html)?.[1] ?? html.replace(/<head\b[\s\S]*?<\/head>/i, "").replace(/<\/?(html|body)\b[^>]*>/gi, "");
  return { body: inner.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ""), styles };
}

const phaseText = (p: PhaseLine): string => (p.state === "done" ? `Done ${escapeHtml(p.when)}` : p.state === "due" ? `Due ${escapeHtml(p.when)}` : "Not yet");

export function reportPage(m: ReportModel): string {
  const phases = m.phases.length === 0 ? "" : `<section aria-labelledby="rp-ph"><h2 id="rp-ph">Progress</h2><ol class="rp-steps">${m.phases.map((p) => `<li><strong>${escapeHtml(p.label)}</strong>: ${phaseText(p)}</li>`).join("")}</ol></section>`;
  const others = m.others.length === 0 ? "" : `<section class="rp-noprint" aria-labelledby="rp-ot"><h2 id="rp-ot">Your reports</h2><ul class="rp-list">${m.others.map((o) => `<li><a href="${escapeHtml(o.href)}">${escapeHtml(o.title)}</a> <span class="rp-mu">${escapeHtml(o.date)}</span></li>`).join("")}</ul></section>`;
  return withPrint(shell(m.title, m.org, `<main class="rp-card rp-report" id="report"><h1 class="rp-sr">${escapeHtml(m.title)}</h1><div class="rp-mail">${m.bodyHtml}</div>${phases}${others}</main>`, m.styles));
}

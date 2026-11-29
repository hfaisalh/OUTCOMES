/**
 * templates-preview.ts
 *
 * What it does: draws the preview of a template (DECISIONS 350): the email merged with an invented sample gift in a sandboxed frame, or its plain-text version, with the list of checks beside it. It is drawn again on every keystroke, apart from the controls above it, so typing is never interrupted.
 * Who calls it: templates-page.ts (the first draw) and templates-events.ts (each change). Depends on: the pure rules in modules/22-templates. Pure: the draft in, HTML out.
 * Data flow: the draft and the conditions in; the checks (validate.ts), the cleaned HTML, the merged email and its plain text are worked out, and one block of HTML out.
 *
 * Rules:
 * - Rule: the frame has sandbox with nothing allowed, so nothing in an email can run a script, submit a form or open a window, whatever was pasted.
 * - Rule: the preview shows what the donor would get: the cleaned HTML, merged with the sample gift. A sample photo is drawn inside the page, so no address is called.
 * - Rule: an error or a warning is said in words with a label, never by colour alone.
 * - Rule (DECISIONS 351): the frame is as tall as the email needs, estimated from what it holds (templates-frame.ts), so the whole email shows without scrolling inside the frame.
 */

import { sampleValues, type ReportField } from "../../modules/22-templates/fields";
import { toPlainText } from "../../modules/22-templates/plain-text";
import { escapeHtml, renderTemplate } from "../../modules/22-templates/render";
import { knownOf, validateTemplate } from "../../modules/22-templates/validate";
import { frameHeight } from "./templates-frame";
import type { TemplatesUi } from "./templates-ui";

const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="140"><rect width="200" height="140" fill="#e8eefb"/><text x="100" y="75" text-anchor="middle" font-family="Arial" font-size="14" fill="#284aa0">Sample photo</text></svg>')}`;

export function previewOf(ui: TemplatesUi, extras: ReportField[]) {
  const checked = validateTemplate({ name: ui.name, kind: ui.kind, subject: ui.subject, html: ui.html }, extras);
  const known = knownOf(extras);
  const gift = { values: { ...sampleValues(extras), beneficiary_photo: PHOTO }, flags: ui.flags };
  const body = renderTemplate(checked.html, known, gift).text;
  const subject = renderTemplate(ui.subject, known, gift, false).text;
  return { checked, body, subject, text: toPlainText(body) };
}

export function previewHtml(ui: TemplatesUi, extras: ReportField[]): string {
  const p = previewOf(ui, extras);
  const checks = p.checked.messages.length === 0
    ? '<p class="tp-ok"><span class="pill ready">Checked</span> No problems found.</p>'
    : `<ul class="tp-checks">${p.checked.messages.map((m) => `<li><span class="pill ${m.level === "error" ? "review" : "unrouted"}">${m.level === "error" ? "Error" : "Warning"}</span> ${escapeHtml(m.text)}</li>`).join("")}</ul>`;
  const doc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f2f4f8">${p.body}`;
  const frame = ui.html.trim() === ""
    ? '<div class="empty">Paste the HTML of the email to see it here.</div>'
    : ui.mode === "text" ? `<pre class="tp-text" tabindex="0" aria-label="Plain text version">${escapeHtml(p.text)}</pre>`
    : `<div class="tp-frame-wrap" tabindex="0" role="region" aria-label="Email preview"><iframe class="tp-frame ${ui.width}" style="height:${frameHeight(p.body, ui.width)}px" title="Preview of the email" sandbox="" srcdoc="${escapeHtml(doc)}"></iframe></div>`;
  return `<p class="tp-subject"><b>Subject:</b> ${escapeHtml(p.subject) || '<span class="muted">none yet</span>'}</p>${frame}<h3 class="tp-h3">Checks</h3>${checks}`;
}

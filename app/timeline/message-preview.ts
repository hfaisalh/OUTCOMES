/**
 * message-preview.ts
 *
 * What it does: the "View the message" part of a message event in a gift's History (DECISIONS 399): the email as the donor would see it, folded away until asked for.
 * Who calls it: timeline-card.ts. Depends on: the template merge (modules/22-templates) and the preview height (app/templates/templates-frame.ts). Pure: it takes the View and a message ID and returns HTML.
 * Data flow: the message's saved values and its template in; a closed <details> holding a sandboxed frame out.
 *
 * Rules:
 * - Rule (privacy): the report link is never shown. The frame is sandboxed, so nothing in a template can run.
 */

import { knownOf } from "../../modules/22-templates/validate";
import { escapeHtml, renderTemplate } from "../../modules/22-templates/render";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import type { View } from "../shared/pages";
import { frameHeight } from "../templates/templates-frame";

export function messagePreview(v: View, id: string): string {
  const message = v.outbox?.records.find((i) => i.id === id);
  const template = message && v.templates?.records.find((t) => t.id === message.templateId);
  if (!message || !template) return "";
  const extras = reportFieldsOf(v.outcomeTypes ?? [], (v.kindFeatures ?? {}) as SavedFeatures);
  const values = { ...message.mergeValues, report_link: "#", report_password: "" };
  const body = renderTemplate(template.html, knownOf(extras), { values, flags: message.flags }).text;
  const doc = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f2f4f8">${body}`;
  return `<details class="hist-msg"><summary>View the message</summary><p class="muted">Subject: ${escapeHtml(message.subject)}</p>
    <div class="tp-frame-wrap" tabindex="0" role="region" aria-label="The message"><iframe class="tp-frame desktop" style="height:${frameHeight(body, "desktop")}px" title="The message" sandbox="" srcdoc="${escapeHtml(doc)}"></iframe></div></details>`;
}

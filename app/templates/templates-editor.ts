/**
 * templates-editor.ts
 *
 * What it does: the form for one template (DECISIONS 350): its name, what it is for, the subject, the pasted HTML, the fields and conditions that can be dropped in, and the Save, Reset and Remove buttons. The palette is the catalogue, so it only ever offers what the server will accept.
 * Who calls it: templates-page.ts. Depends on: the catalogue (modules/22-templates/fields.ts) and the shared helpers. Pure: the draft in, HTML out.
 * Data flow: the draft comes from the screen state; typing is handled by templates-events.ts, which keeps the draft and redraws only the preview.
 *
 * Rules:
 * - Rule: every control has a visible label. A field or condition button inserts its text where the cursor is, so no one has to remember the spelling.
 * - Rule: Remove asks twice, because a template cannot be brought back.
 */

import { catalogue, type ReportField } from "../../modules/22-templates/fields";
import { KINDS } from "../../modules/22-templates/validate";
import type { Template } from "../../modules/22-templates/templates";
import { esc } from "../shared/pages";
import { isDirty, type TemplatesUi } from "./templates-ui";

export function editorHtml(ui: TemplatesUi, saved: Template | undefined, extras: ReportField[]): string {
  const c = catalogue(extras);
  const fields = c.fields.map((f) => `<button type="button" class="tp-chip" data-tpl="ins" data-text="{{${esc(f.id)}}}" title="${esc(f.what)}">${esc(f.label)}</button>`).join("");
  const conds = c.conditions.map((x) => `<button type="button" class="tp-chip" data-tpl="ins" data-text="{{#if ${esc(x.id)}}}{{/if}}" title="${esc(x.what)}">${esc(x.label)}</button>`).join("");
  const dirty = isDirty(ui, saved);
  return `<div class="card tp-editor"><div class="pf-head"><h2>${saved ? esc(saved.name) : "New template"} <span class="muted">${saved ? `version ${saved.version}` : "not saved yet"}</span></h2><span id="tp-dirty" class="pill unrouted"${dirty ? "" : " hidden"}>Not saved</span></div>
    <div class="pf-grid">
      <label class="wf-field"><span>Name</span><input id="tp-name" data-tpl-in="name" value="${esc(ui.name)}" autocomplete="off" maxlength="80"></label>
      <label class="wf-field"><span>What it is for</span><select id="tp-kind" data-tpl-in="kind">${KINDS.map((k) => `<option value="${k.id}"${k.id === ui.kind ? " selected" : ""}>${esc(k.label)}</option>`).join("")}</select></label>
    </div>
    <label class="wf-field"><span>Subject</span><input id="tp-subject" data-tpl-in="subject" value="${esc(ui.subject)}" autocomplete="off" maxlength="150"></label>
    <label class="wf-field"><span>HTML of the email (paste it from your email tool)</span><textarea id="tp-html" data-tpl-in="html" class="tp-html" rows="14" spellcheck="false" autocomplete="off">${esc(ui.html)}</textarea></label>
    <div class="tp-palette"><div role="group" aria-label="Fields"><b>Fields</b><div class="tp-chips">${fields}</div></div><div role="group" aria-label="Conditions"><b>Show a section only when</b><div class="tp-chips">${conds}</div></div></div>
    <p class="muted">Click a field to put it where your cursor is. A condition makes a section that is shown only when it is true: put the words between its two brackets. Rules about when and to whom it is sent are not set here.</p>
    <div class="actions"><button class="primary" type="button" data-tpl="save">Save</button>${saved?.starter ? '<button type="button" data-tpl="reset">Reset to the starter</button>' : ""}${saved ? (ui.confirmRemove ? '<button type="button" class="danger" data-tpl="remove">Yes, remove it</button><button type="button" data-tpl="remove-cancel">Keep it</button>' : '<button type="button" data-tpl="remove-ask">Remove</button>') : ""}</div></div>`;
}

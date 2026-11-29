/**
 * templates-page.ts
 *
 * What it does: the Templates page under Settings (DECISIONS 350): the templates for the emails a donor receives, a form to paste the HTML of one and drop fields into it, and a preview with an invented gift. Nothing is sent from here.
 * Who calls it: app/draw/page-body.ts, for a person who may map frameworks, when the feature "Report templates" is on. Depends on: its parts in this folder, the pure rules in modules/22-templates and the View type.
 * Data flow: the saved templates come from the server's answer; what is being typed is kept in the screen state (templates-ui.ts). Saving, removing and the starters ask the server (templates-events.ts).
 *
 * Rules:
 * - Rule: the layout is a list beside the open template; the form and the preview sit side by side while there is room and stack when there is not.
 * - Rule: the preview shows only an invented gift. A real donor or child is never shown here.
 */

import { introHtml } from "../shared/intro";
import { CONDITIONS } from "../../modules/22-templates/fields";
import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { esc, type View } from "../shared/pages";
import { switchHtml } from "../shared/switch";
import { editorHtml } from "./templates-editor";
import { usedBy } from "../../modules/22-templates/resolve";
import { listHtml } from "./templates-list";
import { previewHtml } from "./templates-preview";
import type { TemplatesUi } from "./templates-ui";

export function toolbarHtml(ui: TemplatesUi): string {
  const pressed = (on: boolean): string => ` aria-pressed="${on ? "true" : "false"}"${on ? ' class="on"' : ""}`;
  return `<div class="tp-bar" role="group" aria-label="Preview controls">
    <span class="tp-seg" role="group" aria-label="Width"><button type="button" data-tpl="width" data-w="desktop"${pressed(ui.width === "desktop")}>Desktop</button><button type="button" data-tpl="width" data-w="mobile"${pressed(ui.width === "mobile")}>Mobile</button></span>
    <span class="tp-seg" role="group" aria-label="View"><button type="button" data-tpl="mode" data-m="email"${pressed(ui.mode === "email")}>Email</button><button type="button" data-tpl="mode" data-m="text"${pressed(ui.mode === "text")}>Plain text</button></span></div>
    <fieldset class="tp-flags"><legend>Show the sections for</legend>${CONDITIONS.map((c) => switchHtml({ label: c.label, on: ui.flags[c.id] === true, attrs: `data-tpl-flag="${c.id}"`, hint: c.what })).join("")}</fieldset>`;
}

export function templatesPage(v: View, ui: TemplatesUi): string {
  const list = v.templates?.records ?? [];
  const saved = list.find((t) => t.id === ui.sel);
  const extras = reportFieldsOf(v.outcomeTypes ?? [], (v.kindFeatures ?? {}) as SavedFeatures);
  const open = ui.sel !== "" && (ui.sel === "new" || saved !== undefined);
  const work = open
    ? `<div class="tp-work">${editorHtml(ui, saved, extras)}<div class="card tp-preview"><div class="pf-head"><h2>Preview</h2><span class="muted">An invented gift, nothing is sent</span></div>${toolbarHtml(ui)}<div id="tp-out" aria-live="polite">${previewHtml(ui, extras)}</div></div></div>`
    : `<div class="card"><div class="empty">${list.length === 0 ? "Load the full set of templates, or make a new template, to begin." : "Choose a template on the left, or make a new one."}</div></div>`;
  return `<h1>Templates</h1>
    ${introHtml(`The emails a donor receives: a progress report, a note about payments and a request for feedback. Design the look in any email tool, paste its HTML here, and put a field such as the supporter's name where the words change. A template is made once and any workflow can use it. When it is sent, and to whom, is set elsewhere. Nothing is sent from this page.`)}
    ${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}${ui.warnings.length > 0 ? `<div class="note" role="status">${ui.warnings.map((w) => esc(w)).join(" ")}</div>` : ""}${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    <div class="tp-layout">${listHtml(list, ui.sel, usedBy(list, v.frameworks ?? [], v.outcomeTypes ?? []))}${work}</div>`;
}

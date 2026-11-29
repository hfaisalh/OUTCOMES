/**
 * workflow-template-row.ts
 *
 * What it does: the "Template" row on the Report and Feedback panels of a workflow (DECISIONS 351). It says which template the workflow uses ("Default: Sponsorship progress report" or the one chosen), lets a person choose another from a drop-down, and links to the template on the Templates page. It says plainly when the feature is off, when there are no templates yet, and when a slot is not used by the workflow.
 * Who calls it: app/setup/workflows-page.ts, for the Report panel (the report, and the payment reminder for a workflow whose gifts keep being paid) and the Feedback panel. Depends on: the matching rules in modules/22-templates and the View type. Pure: a workflow and a View in, HTML out.
 * Data flow: the library comes from the saved templates in the View; a choice in the drop-down is handled by app/setup/workflow-events.ts, which saves it on the workflow.
 *
 * Rules:
 * - Rule: nobody has to choose. The first option is always the default, and choosing it takes the choice back.
 * - Rule: the drop-down lists only templates made for that slot (reports for the report, and so on).
 * - Rule: what the row says is in words, never by colour alone.
 */

import { slotInfo, type Slot } from "../../modules/22-templates/choice";
import { resolveTemplates } from "../../modules/22-templates/resolve";
import { featureOn } from "../../modules/20-platform/features";
import { typeForFramework } from "../../modules/05-outcomes/outcome-types";
import type { FrameworkTemplate } from "../../modules/02-project-rules/categories";
import { esc, type View } from "../shared/pages";

export function templateRowHtml(f: FrameworkTemplate, slot: Slot, v: View): string {
  const info = slotInfo(slot);
  const head = `<span class="wf-tpl-label">${esc(info.label)} template</span>`;
  if (!featureOn(v.features, "templates")) return `<div class="wf-tpl">${head}<p class="muted">Report templates are switched off for this organisation, so no template is used yet. A platform administrator can switch them on.</p></div>`;
  const library = v.templates?.records ?? [];
  const pick = resolveTemplates(f, library, typeForFramework(v.outcomeTypes ?? [], f.id))[slot];
  if (pick.defaultName === "") return `<div class="wf-tpl">${head}<p class="muted">${esc(pick.note)}</p></div>`;
  if (library.length === 0) return `<div class="wf-tpl">${head}<p class="muted">No templates yet. This workflow will use ${esc(pick.defaultName)} once the templates are loaded. <button type="button" class="chipbtn" data-tpl-goto="">Open Templates and load the full set</button></p></div>`;
  const own = f[info.field];
  const chosen = own !== undefined && library.some((t) => t.id === own && t.kind === info.kind) ? own : "";
  const options = [`<option value=""${chosen === "" ? " selected" : ""}>Default: ${esc(pick.defaultName)}</option>`, ...library.filter((t) => t.kind === info.kind).map((t) => `<option value="${esc(t.id)}"${t.id === chosen ? " selected" : ""}>${esc(t.name)}</option>`)].join("");
  const using = pick.template
    ? `Using ${pick.source === "chosen" ? "your choice" : "the default"}: ${esc(pick.template.name)}, version ${pick.template.version}. <button type="button" class="chipbtn" data-tpl-goto="${esc(pick.template.id)}">Open it</button>`
    : `${esc(pick.note)} <button type="button" class="chipbtn" data-tpl-goto="">Open Templates</button>`;
  return `<div class="wf-tpl"><label class="wf-field">${head}<select data-wf-template="${esc(f.id)}|${slot}">${options}</select></label><p class="muted">${using}</p></div>`;
}

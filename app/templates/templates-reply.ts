/**
 * templates-reply.ts
 *
 * What it does: puts the answer to one template request into the screen state (DECISIONS 350): the new list of templates, which template is open after a save, a remove or a reset, and the note or warnings to show. The server's answer and the demo's result are handled the same way, so the page behaves the same in both.
 * Who calls it: app/outcomes/live-reply.ts (signed in) and app/templates/templates-demo.ts (the demo). Depends on: app/state.ts and templates-ui.ts.
 * Data flow: the new Templates, the request and the note in; the state's list, the open template and the draft changed.
 *
 * Rules:
 * - Rule: after Save the saved template is the one that is open, so a new template gets its ID and the draft matches what was kept (the HTML is the cleaned HTML).
 * - Rule: after Remove nothing is open. After a reset the draft is the starter again.
 */

import type { Templates } from "../../modules/22-templates/templates";
import { state } from "../state";
import { openTemplate } from "./templates-ui";

export interface TemplateNote { id: string; message: string; warnings: string[] }

export function applyTemplateReply(templates: Templates, body: Record<string, unknown>, note: TemplateNote): void {
  const ui = state.tplUi;
  state.templates = templates;
  const action = String(body["action"] ?? "");
  if (action === "tpl-remove") { ui.sel = ""; }
  else if (action === "tpl-save" || action === "tpl-reset") { openTemplate(ui, templates.records.find((t) => t.id === note.id)); }
  else if (ui.sel !== "" && ui.sel !== "new") { openTemplate(ui, templates.records.find((t) => t.id === ui.sel)); }
  ui.note = note.message;
  ui.warnings = action === "tpl-save" ? note.warnings : [];
  ui.error = "";
}

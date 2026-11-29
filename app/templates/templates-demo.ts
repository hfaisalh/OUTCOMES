/**
 * templates-demo.ts
 *
 * What it does: a template request in the demo (not signed in): the same pure rules the server runs, applied to the shell state in the browser. Nothing is saved anywhere, so the demo can be tried freely (DECISIONS 350).
 * Who calls it: app/outcomes/demo-change.ts, at the start of every demo change. Depends on: the pure rules in modules/22-templates, app/state.ts and templates-reply.ts.
 * Data flow: the request in; the shell state's templates changed, or the error kept for the page to show.
 */

import { reportFieldsOf } from "../../modules/22-templates/report-fields";
import { applyTemplateAction } from "../../modules/22-templates/templates";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { setLastError } from "../outcomes/outcome-change";
import { state } from "../state";
import { applyTemplateReply } from "./templates-reply";

// Returns true when the request was a template request, so the caller stops there.
export function templatesDemo(body: Record<string, unknown>): boolean {
  if (typeof body["action"] !== "string" || !body["action"].startsWith("tpl-")) return false;
  const r = applyTemplateAction(state.templates, body, "You", new Date().toISOString(), reportFieldsOf(state.outcomeTypes, state.kindFeatures as SavedFeatures));
  if (!r) { state.message = "That request is not understood."; setLastError(state.message); }
  else if ("error" in r) { state.message = r.error; setLastError(r.error); }
  else applyTemplateReply(r.value, body, { id: r.id ?? "", message: r.message, warnings: r.warnings });
  return true;
}

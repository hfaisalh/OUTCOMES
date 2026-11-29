/**
 * templates.ts
 *
 * What it does: the server side of the report and feedback templates (tpl-*): save, remove, add the starters and reset one (DECISIONS 350). Answers: tpl-save, tpl-remove, tpl-starters, tpl-reset.
 * Who calls it: the action table (table.ts), through outcomes-handler.ts. Depends on: context.ts (the request, the state and the helpers), the pure rules in modules/22-templates and the feature switches.
 * Data flow: the request body and the shared state (ctx.S) in; the templates saved with the setup and the whole picture out, with a note of what was warned about.
 *
 * Rules:
 * - Rule: the change needs the same permission as any setup change (to map frameworks), which outcomes-handler.ts already requires of every change.
 * - Rule (DECISIONS 332): while the feature "Report templates" is off for the organisation the server refuses every template request, so a switched-off feature cannot be used by sending the request by hand.
 * - Rule: the beneficiary details a template may use are worked out here from the outcome types and the kinds of benefit, never taken from the request.
 */

import { featureOn } from "../../20-platform/features.js";
import { reportFieldsOf } from "../../22-templates/report-fields.js";
import { applyTemplateAction } from "../../22-templates/templates.js";
import type { SavedFeatures } from "../../02-project-rules/kind-features.js";
import type { HttpResponse } from "../http.js";
import type { OutCtx } from "./context.js";

// --- templateAction ---
export async function templateAction(c: OutCtx): Promise<HttpResponse> {
  const { config, b, at, a, S, fail, save, reply } = c;
  if (!featureOn(config.features, "templates")) return fail("Report templates are not switched on for this organisation.");
  const extras = reportFieldsOf(S.outcomeTypes, (config.kindFeatures ?? {}) as SavedFeatures);
  const r = applyTemplateAction(S.templates, b, a.claims.name, at, extras);
  if (!r) return fail("That request is not understood.");
  if ("error" in r) return fail(r.error);
  S.templates = r.value;
  await save({ ...config, templates: S.templates });
  return reply({ templateNote: { id: r.id ?? "", message: r.message, warnings: r.warnings } });
}

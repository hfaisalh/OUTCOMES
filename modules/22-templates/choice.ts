/**
 * choice.ts
 *
 * What it does: the template choices a workflow may hold (DECISIONS 351): one for its report, one for its reminder about payments and one for its feedback request. All three are optional, because a workflow that chooses nothing is given a default (defaults.ts). This file also holds the one change a person makes: choose a template for a slot, or go back to the default.
 * Who calls it: the workflow type (modules/02-project-rules/categories.ts, which extends this), the Workflows page when a person picks a template, and the tests. Depends on: templates.ts and validate.ts for the kinds only. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the workflows, the library and a request in; the changed workflows, or an error in plain words, out.
 *
 * Rules:
 * - Rule: an organisation never has to choose. A workflow with no choice uses the default, and choosing "default" removes the choice.
 * - Rule: a template can only be chosen for the slot it is made for: a report for the report, a reminder for the reminder, a feedback request for feedback. A template that is not in the library is refused.
 * - Rule: nothing here sends anything or says when. When and to whom belong to the sending rules (DECISIONS 350).
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import type { Template } from "./templates.js";
import type { Kind } from "./validate.js";

// What a workflow may hold. Each is the ID of a template (TPL-0001), absent when the workflow uses the default.
export interface TemplateChoice { reportTemplate?: string; reminderTemplate?: string; feedbackTemplate?: string }

export type Slot = "report" | "reminder" | "feedback";
export const SLOTS: { slot: Slot; field: keyof TemplateChoice; kind: Kind; label: string }[] = [
  { slot: "report", field: "reportTemplate", kind: "report", label: "Report" },
  { slot: "reminder", field: "reminderTemplate", kind: "reminder", label: "Payment reminder" },
  { slot: "feedback", field: "feedbackTemplate", kind: "feedback", label: "Feedback request" },
];
export const slotInfo = (slot: Slot) => SLOTS.find((s) => s.slot === slot) as (typeof SLOTS)[number];

export type Changed = { frameworks: FrameworkTemplate[] } | { error: string };

// Choose a template for a slot of a workflow. An empty template ID takes the choice back, so the default shows again.
export function setTemplateChoice(frameworks: FrameworkTemplate[], library: Template[], workflowId: string, slot: string, templateId: string): Changed {
  const info = SLOTS.find((s) => s.slot === slot);
  if (!info) return { error: "That kind of template is not known." };
  if (!frameworks.some((f) => f.id === workflowId)) return { error: "That workflow is not there any more." };
  if (templateId !== "") {
    const t = library.find((x) => x.id === templateId);
    if (!t) return { error: "That template is not there any more." };
    if (t.kind !== info.kind) return { error: `A ${info.label.toLowerCase()} needs a template made for it, and that one is not.` };
  }
  return { frameworks: frameworks.map((f) => { if (f.id !== workflowId) return f; const { [info.field]: _gone, ...rest } = f; return templateId === "" ? rest : { ...rest, [info.field]: templateId }; }) };
}

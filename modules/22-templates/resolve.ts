/**
 * resolve.ts
 *
 * What it does: works out which template each slot of a workflow uses (DECISIONS 351), and which workflows use each template. A workflow's own choice wins; otherwise the default picked from what the workflow is; otherwise nothing, with the reason.
 * Who calls it: the Workflows page (the Template row on the Report and Feedback panels), the Templates page (the "Used by" line), the sending rules later, and the tests. Depends on: choice.ts, defaults.ts, templates.ts and the starters. Pure.
 * Data flow: a workflow, the library of templates (and the outcome types) in; for each of the three slots, the template, where it came from, and a short message out.
 *
 * Rules:
 * - Rule: a workflow's own choice is used if that template is still in the library and is the right kind. If it was removed, the default is used again, so a removed template never leaves a workflow without one.
 * - Rule: the default is the library's template made from the default starter. If the organisation removed that one too, the slot has no template and says so, so the answer is "load the full set", never a silent gap.
 * - Rule: a slot a workflow does not use (a payment reminder for a gift paid once, feedback switched off) has no template and says why.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { typeForFramework, type OutcomeType } from "../05-outcomes/outcome-types.js";
import { SLOTS, type Slot } from "./choice.js";
import { defaultTemplatesFor } from "./defaults.js";
import { starterByKey } from "./starters/index.js";
import type { Template } from "./templates.js";

export type Source = "chosen" | "default" | "none";
export interface Pick {
  slot: Slot;
  template: Template | null;
  source: Source;
  defaultName: string; // the name of the default starter, "" when the slot is not used
  note: string; // why there is no template, "" when there is one
}
export type Picks = Record<Slot, Pick>;

export function resolveTemplates(fw: FrameworkTemplate, library: Template[], type?: OutcomeType): Picks {
  const keys = defaultTemplatesFor(fw, type);
  const one = (slot: Slot): Pick => {
    const info = SLOTS.find((s) => s.slot === slot)!;
    const key = keys[slot];
    const defaultName = key === null ? "" : starterByKey(key)?.name ?? "";
    if (key === null) return { slot, template: null, source: "none", defaultName, note: slot === "feedback" ? "This workflow does not ask for feedback." : "A gift that is paid once cannot fall behind, so it has no payment reminder." };
    const own = fw[info.field];
    const chosen = own === undefined ? undefined : library.find((t) => t.id === own && t.kind === info.kind);
    if (chosen) return { slot, template: chosen, source: "chosen", defaultName, note: "" };
    const standard = library.find((t) => t.starter === key);
    return standard ? { slot, template: standard, source: "default", defaultName, note: "" } : { slot, template: null, source: "none", defaultName, note: `The default, ${defaultName}, is not in your templates. Load the full set to add it.` };
  };
  return { report: one("report"), reminder: one("reminder"), feedback: one("feedback") };
}

// Where each template is used: its ID to the workflows (and the slot) that use it, counting the defaults.
export function usedBy(library: Template[], frameworks: FrameworkTemplate[], types: OutcomeType[] = []): Record<string, { workflow: string; slot: Slot }[]> {
  const out: Record<string, { workflow: string; slot: Slot }[]> = {};
  for (const fw of frameworks) {
    const picks = resolveTemplates(fw, library, typeForFramework(types, fw.id));
    for (const pick of Object.values(picks)) if (pick.template) (out[pick.template.id] ??= []).push({ workflow: fw.name, slot: pick.slot });
  }
  return out;
}

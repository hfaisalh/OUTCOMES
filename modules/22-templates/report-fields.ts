/**
 * report-fields.ts
 *
 * What it does: finds the beneficiary details an organisation has switched on "In the donor report", from its outcome types and its kinds of benefit, so a template may merge them in (DECISIONS 350).
 * Who calls it: the server (to check a template) and the Templates page (the field palette). Depends on: outcome-types.ts and kind-features.ts (the lists and the defaults), fields.ts (the privacy rule). Pure.
 * Data flow: the outcome types and the saved kind features in; a short list of safe details out.
 *
 * Rules:
 * - Rule: only details switched on "In the donor report" are listed, and never a GPS location, photo or video (those are handled apart), and never a detail the privacy rule in fields.ts refuses.
 * - Rule: the same detail named in two places is listed once.
 */

import type { OutcomeType } from "../05-outcomes/outcome-types.js";
import { featuresOf, type SavedFeatures } from "../02-project-rules/kind-features.js";
import { KINDS } from "../02-project-rules/benefits.js";
import { safeDetail, type ReportField } from "./fields.js";

const PLAIN = new Set(["text", "longtext", "number", "date", "choice"]);

export function reportFieldsOf(types: OutcomeType[], saved: SavedFeatures = {}): ReportField[] {
  const found: ReportField[] = [
    ...types.flatMap((t) => t.fields.filter((f) => f.inReport && PLAIN.has(f.kind)).map((f) => ({ id: f.id, label: f.label }))),
    ...KINDS.flatMap((k) => featuresOf(saved, k.id).fields.filter((f) => f.inReport && PLAIN.has(f.type)).map((f) => ({ id: f.id, label: f.label }))),
  ].filter(safeDetail);
  const seen = new Set<string>();
  return found.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
}

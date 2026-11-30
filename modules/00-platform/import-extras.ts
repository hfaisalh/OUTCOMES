/**
 * import-extras.ts
 *
 * What it does: the two things an upload keeps beside the gifts: the CRM's whole catalogue (DECISIONS 387) and what each Salesforce benefit became (DECISIONS 388).
 * Who calls it: handlers.ts (the import). Depends on: the catalogue list. Pure.
 * Data flow: the request body in; only the settings to change, cleaned, out.
 */

import { cleanCatalogue, type CatalogueItem } from "../01e-crm-export-adapter/catalogue-list.js";

// Rule: choices are plain text pairs, limited in number and length, so a request cannot fill the database.
export function cleanChoices(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  return Object.fromEntries(Object.entries(input as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== "").slice(0, 200).map(([k, v]) => [k.slice(0, 200), v.slice(0, 60)]));
}

export function importExtras(body: unknown, saved: { sfChoices?: Record<string, string> }): { itemCatalogue?: CatalogueItem[]; sfChoices?: Record<string, string> } {
  const b = (body ?? {}) as { catalogue?: unknown; choices?: unknown };
  const catalogue = cleanCatalogue(b.catalogue);
  const choices = cleanChoices(b.choices);
  return { ...(catalogue.length > 0 ? { itemCatalogue: catalogue } : {}), ...(Object.keys(choices).length > 0 ? { sfChoices: { ...saved.sfChoices, ...choices } } : {}) };
}

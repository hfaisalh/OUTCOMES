/**
 * catalogue-list.ts
 *
 * What it does: lists every item of the CRM's catalogue, with or without a feedback trigger, so another system's benefits can be matched to items that exist (DECISIONS 387),
 * and so the items that need feedback can be set up before any gift has arrived (DECISIONS 450).
 * Who calls it: app/session/load-files.ts (from the files) and the import endpoint (to check what was sent). Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: only the item code, the name and whether it needs feedback are kept. Prices and everything else stay behind.
 * - Rule: each code once, at most 2,000 items.
 */

export interface CatalogueItem { id: string; name: string; feedback?: true } // feedback: the catalogue says this item needs a feedback report
export const MAX_ITEMS = 2000;

// From a list of {id, name}-like values: trimmed, each code once, empty ones dropped. Anything else gives an empty list.
export function cleanCatalogue(input: unknown): CatalogueItem[] {
  const out = new Map<string, CatalogueItem>();
  for (const x of Array.isArray(input) ? input : []) {
    const id = String((x as { id?: unknown })?.id ?? "").trim().slice(0, 60);
    const name = String((x as { name?: unknown })?.name ?? "").trim().slice(0, 200);
    if (id !== "" && name !== "" && !out.has(id) && out.size < MAX_ITEMS) out.set(id, { id, name, ...((x as { feedback?: unknown }).feedback === true ? { feedback: true as const } : {}) });
  }
  return [...out.values()];
}

// Rule (DECISIONS 450): the items to set up are the ones the catalogue marks for feedback. An item with gifts is already listed, so it is not added twice.
export function itemsToSetUp(catalogue: CatalogueItem[], have: ReadonlySet<string>): { id: string; name: string; count: number }[] {
  return catalogue.filter((c) => c.feedback === true && !have.has(c.id)).map((c) => ({ id: c.id, name: c.name, count: 0 }));
}

// From the chosen files: the Catalogue items file is the one with Item SKU, Item and Feedback type.
export function catalogueFromFiles(files: Record<string, string>[][]): CatalogueItem[] {
  const file = files.find((f) => f[0] !== undefined && "Item SKU" in f[0] && "Feedback type" in f[0]);
  // Rule: "Feedback report" (or the CRM's own code 2) means the item needs feedback, the same reading as the export adapter.
  const needs = (t: string | undefined): boolean => ["feedback report", "2"].includes((t ?? "").trim().toLowerCase());
  return cleanCatalogue((file ?? []).map((r) => ({ id: r["Item SKU"], name: r["Item"], ...(needs(r["Feedback type"]) ? { feedback: true } : {}) })));
}

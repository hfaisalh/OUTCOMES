/**
 * catalogue-list.ts
 *
 * What it does: lists every item of the CRM's catalogue, with or without a feedback trigger, so another system's benefits can be matched to items that exist (DECISIONS 387).
 * Who calls it: app/session/load-files.ts (from the files) and the import endpoint (to check what was sent). Depends on: nothing. Pure.
 *
 * Rules:
 * - Rule: only the item code and name are kept. Prices and everything else stay behind.
 * - Rule: each code once, at most 2,000 items.
 */

export interface CatalogueItem { id: string; name: string }
export const MAX_ITEMS = 2000;

// From a list of {id, name}-like values: trimmed, each code once, empty ones dropped. Anything else gives an empty list.
export function cleanCatalogue(input: unknown): CatalogueItem[] {
  const out = new Map<string, string>();
  for (const x of Array.isArray(input) ? input : []) {
    const id = String((x as { id?: unknown })?.id ?? "").trim().slice(0, 60);
    const name = String((x as { name?: unknown })?.name ?? "").trim().slice(0, 200);
    if (id !== "" && name !== "" && !out.has(id) && out.size < MAX_ITEMS) out.set(id, name);
  }
  return [...out].map(([id, name]) => ({ id, name }));
}

// From the chosen files: the Catalogue items file is the one with Item SKU, Item and Feedback type.
export function catalogueFromFiles(files: Record<string, string>[][]): CatalogueItem[] {
  const file = files.find((f) => f[0] !== undefined && "Item SKU" in f[0] && "Feedback type" in f[0]);
  return cleanCatalogue((file ?? []).map((r) => ({ id: r["Item SKU"], name: r["Item"] })));
}

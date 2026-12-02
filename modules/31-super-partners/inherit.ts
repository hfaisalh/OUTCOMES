/**
 * inherit.ts
 *
 * What it does: gives a super partner's organisation the setup of the items it is handed (DECISIONS 436): the category each item is sorted into, its workflow, and its own settings (icon, kind of benefit, units, timeline) and the outcome types of its workflow, copied from the organisation that funds it. So a gift arrives ready to work, with no catalogue or CRM of its own.
 * Who calls it: modules/00-platform/super-handler.ts when gifts are accepted, and the tests. Depends on: the setup's shapes. Pure: two setups and the items in, the super partner's setup (added to) and what was added out.
 *
 * Rules:
 * - Rule: it only adds what is missing. An item, category, workflow or type the super partner already has is never changed: after the first copy they are its own, to organise as it wants.
 * - Rule: a copy is taken on the day of the handover. A later change by the funding organisation does not reach a workflow already copied.
 */

import type { Category, FrameworkTemplate, ItemMap } from "../02-project-rules/categories.js";

// The parts of a saved setup that say how an item is worked.
export interface SetupParts {
  categories: Category[];
  itemMap: ItemMap;
  frameworks?: FrameworkTemplate[];
  itemFramework?: Record<string, string>;
  itemIcons?: Record<string, string>;
  itemKinds?: Record<string, string>;
  itemUnits?: Record<string, number>;
  itemTimelines?: Record<string, unknown>;
  outcomeTypes?: { id: string; frameworkIds?: string[] }[];
}
const PER_ITEM = ["itemFramework", "itemIcons", "itemKinds", "itemUnits", "itemTimelines"] as const;

export function inheritSetup<T extends SetupParts>(down: T, up: SetupParts, itemIds: string[]): { value: T; added: string[] } {
  const next: SetupParts = { ...down, categories: [...down.categories], itemMap: { ...down.itemMap }, frameworks: [...(down.frameworks ?? [])] };
  const added: string[] = [];
  const workflow = (id: string | undefined): void => {
    if (!id || next.frameworks!.some((f) => f.id === id)) return;
    const f = (up.frameworks ?? []).find((x) => x.id === id);
    if (!f) return;
    next.frameworks!.push(f);
    added.push(`workflow ${f.name}`);
    // The outcome types that belong to this workflow come with it.
    for (const t of up.outcomeTypes ?? []) if (t.frameworkIds?.includes(id) && !(next.outcomeTypes ?? []).some((x) => x.id === t.id)) next.outcomeTypes = [...(next.outcomeTypes ?? []), t];
  };
  for (const item of [...new Set(itemIds)]) {
    if (next.itemMap[item] !== undefined) continue; // the super partner already sorts this item its own way
    const catId = up.itemMap[item];
    if (catId === undefined) continue; // not sorted where it comes from either: it arrives for a person to sort
    const cat = up.categories.find((c) => c.id === catId);
    if (cat && !next.categories.some((c) => c.id === catId)) { next.categories.push(cat); added.push(`category ${cat.name}`); }
    next.itemMap[item] = catId;
    workflow(cat?.frameworkId);
    workflow(up.itemFramework?.[item]);
    for (const part of PER_ITEM) {
      const from = up[part] as Record<string, unknown> | undefined;
      if (from?.[item] !== undefined && (next[part] as Record<string, unknown> | undefined)?.[item] === undefined) (next as unknown as Record<string, Record<string, unknown>>)[part] = { ...((next[part] as Record<string, unknown> | undefined) ?? {}), [item]: from[item] };
    }
    added.push(`item ${item}`);
  }
  return { value: next as T, added };
}

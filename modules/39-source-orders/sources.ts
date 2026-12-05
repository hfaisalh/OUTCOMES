/**
 * sources.ts
 *
 * What it does: the organisation's list of Sources (DECISIONS 531): add one, rename one, retire one and bring it back.
 * Who calls it: actions.ts and the tests. Depends on: types.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a Source is a name only. No balance is kept: AMAL Platform is not an accounting system.
 * - Rule: two Sources never share a name (capitals and spaces ignored).
 * - Rule: a Source is never removed, because orders point at it. It is retired, which hides it from new orders.
 */

import type { Done, Source, SourceOrders } from "./types.js";

const tidy = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 80) : "");
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

export const sourceOf = (so: SourceOrders, id: string): Source | undefined => so.sources.find((s) => s.id === id);
export const sourceName = (so: SourceOrders, id: string): string => sourceOf(so, id)?.name ?? id;
// The Sources a new order may choose.
export const openSources = (so: SourceOrders): Source[] => so.sources.filter((s) => !s.retired);

export function addSource(so: SourceOrders, rawName: unknown): Done<{ orders: SourceOrders; id: string }> {
  const name = tidy(rawName);
  if (name === "") return { error: "Give the Source a name." };
  if (so.sources.some((s) => same(s.name, name))) return { error: `There is already a Source called "${name}".` };
  const n = so.sourceCounter + 1, id = `SRC-${String(n).padStart(2, "0")}`;
  return { value: { orders: { ...so, sources: [...so.sources, { id, name }], sourceCounter: n }, id } };
}

export function renameSource(so: SourceOrders, id: string, rawName: unknown): Done<SourceOrders> {
  const name = tidy(rawName);
  if (!sourceOf(so, id)) return { error: "That Source was not found." };
  if (name === "") return { error: "Give the Source a name." };
  if (so.sources.some((s) => s.id !== id && same(s.name, name))) return { error: `There is already a Source called "${name}".` };
  return { value: { ...so, sources: so.sources.map((s) => (s.id === id ? { ...s, name } : s)) } };
}

// Retires a Source, or brings a retired one back.
export function retireSource(so: SourceOrders, id: string, retired: boolean): Done<SourceOrders> {
  if (!sourceOf(so, id)) return { error: "That Source was not found." };
  return { value: { ...so, sources: so.sources.map((s) => { if (s.id !== id) return s; const { retired: _was, ...rest } = s; return retired ? { ...rest, retired: true as const } : rest; }) } };
}

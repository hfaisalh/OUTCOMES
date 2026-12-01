/**
 * placing.ts
 *
 * What it does: putting a record in a place or group afterwards, its own ID, and the roll-up of how full each place is.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import type { Commitment } from "../04b-commitments/commitments.js";
import { capacityOf, fillOf } from "../05-outcomes/outcomes.js";
import type { Outcome, OutcomeAllocation, Policy } from "../05-outcomes/outcomes.js";
import { clean, same } from "./model.js";
import type { Changed, Node, Project } from "./model.js";

// ---- Placing a beneficiary afterwards (DECISIONS 76) ----

// Rule: put a beneficiary in a place of its partner, or take it out of any place when the id is empty. The place must suit the beneficiary's kind. Groups it was in
// that are not inside the new place are dropped.
export function setPlace(outcomes: Outcome[], partners: Project[], nodes: Node[], outcomeId: string, nodeId: string): Changed<Outcome[]> {
  const o = outcomes.find((x) => x.id === outcomeId);
  if (!o || !o.projectId) return { value: outcomes, error: "That beneficiary was not found, or it belongs to no partner." };
  const p = partners.find((x) => x.id === o.projectId);
  const type = p?.types.find((t) => t.id === o.typeId);
  const node = nodeId === "" ? undefined : nodes.find((x) => x.id === nodeId && x.projectId === o.projectId);
  if (nodeId !== "" && !node) return { value: outcomes, error: "That location was not found in this partner." };
  if (node && type && type.levelId !== "" && node.levelId !== type.levelId) return { value: outcomes, error: `${type.name} beneficiaries belong to a ${p?.levels.find((l) => l.id === type.levelId)?.name ?? "location"}, not a ${p?.levels.find((l) => l.id === node.levelId)?.name ?? "this one"}.` };
  const inside = (gid: string): boolean => { let up = nodes.find((x) => x.id === gid)?.parentId ?? ""; while (up !== "" && up !== node?.id) up = nodes.find((x) => x.id === up)?.parentId ?? ""; return node !== undefined && up === node.id; };
  const groupIds = (o.groupIds ?? []).filter(inside);
  return { value: outcomes.map((x) => { if (x.id !== outcomeId) return x; const { nodeId: _n, groupIds: _g, ...rest } = x; return { ...rest, ...(node ? { nodeId: node.id } : {}), ...(groupIds.length ? { groupIds } : {}) }; }) };
}

// Rule: put a beneficiary in one group of a kind (a class, a house), replacing the one it was in, or take it out of that kind of group when the group id is empty. It needs a place first, the group must be inside that place, and the kind of group must be one its type is grouped by.
export function setGroup(outcomes: Outcome[], partners: Project[], nodes: Node[], outcomeId: string, levelId: string, groupId: string): Changed<Outcome[]> {
  const o = outcomes.find((x) => x.id === outcomeId);
  if (!o || !o.projectId) return { value: outcomes, error: "That beneficiary was not found, or it belongs to no partner." };
  if (!o.nodeId) return { value: outcomes, error: "Put the beneficiary in a location first, since a group is inside a location." };
  const p = partners.find((x) => x.id === o.projectId);
  const type = p?.types.find((t) => t.id === o.typeId);
  if (!type || !(type.groupingIds ?? []).includes(levelId)) return { value: outcomes, error: "That kind of group does not apply to this kind of beneficiary." };
  const without = (o.groupIds ?? []).filter((g) => nodes.find((n) => n.id === g)?.levelId !== levelId);
  let next = without;
  if (groupId !== "") {
    const g = nodes.find((x) => x.id === groupId && x.projectId === o.projectId && x.levelId === levelId);
    if (!g) return { value: outcomes, error: "That group was not found." };
    let up = g.parentId;
    while (up !== "" && up !== o.nodeId) up = nodes.find((x) => x.id === up)?.parentId ?? "";
    if (up !== o.nodeId) return { value: outcomes, error: `${g.name} is not in this beneficiary's location.` };
    next = [...without, g.id];
  }
  return { value: outcomes.map((x) => { if (x.id !== outcomeId) return x; const { groupIds: _g, ...rest } = x; return next.length ? { ...rest, groupIds: next } : rest; }) };
}

// ---- The beneficiary's own ID (DECISIONS 75) ----

// Rule: a beneficiary's ID is unique across the organisation, ignoring capitals. Empty clears it.
export function setRef(outcomes: Outcome[], outcomeId: string, ref: string): Changed<Outcome[]> {
  const id = clean(ref);
  if (!outcomes.some((o) => o.id === outcomeId)) return { value: outcomes, error: "That beneficiary was not found." };
  if (id !== "" && outcomes.some((o) => o.id !== outcomeId && same(o.ref ?? "", id))) return { value: outcomes, error: `The ID "${id}" is already used by another beneficiary.` };
  return { value: outcomes.map((o) => { if (o.id !== outcomeId) return o; const { ref: _r, ...rest } = o; return id === "" ? rest : { ...rest, ref: id }; }) };
}

// Rule: give every beneficiary of a partner that has no ID the next number, in name order, such as A-0001, A-0002. Numbers already used are skipped. Ones with an ID keep it.
export function assignRefs(outcomes: Outcome[], projectId: string, prefix: string, start: number): Changed<Outcome[]> {
  const pre = clean(prefix);
  if (pre === "") return { value: outcomes, error: "Give the IDs a prefix, for example A-." };
  if (!Number.isInteger(start) || start < 0 || start > 999999) return { value: outcomes, error: "Start from a whole number." };
  const used = new Set(outcomes.map((o) => (o.ref ?? "").toLowerCase()).filter((x) => x !== ""));
  const todo = outcomes.filter((o) => o.projectId === projectId && (o.ref ?? "") === "").sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
  if (todo.length === 0) return { value: outcomes, error: "Every beneficiary of this partner already has an ID." };
  const given = new Map<string, string>();
  let n = start;
  for (const o of todo) {
    let id = `${pre}${String(n).padStart(4, "0")}`;
    while (used.has(id.toLowerCase())) id = `${pre}${String(++n).padStart(4, "0")}`;
    used.add(id.toLowerCase());
    given.set(o.id, id);
    n++;
  }
  return { value: outcomes.map((o) => (given.has(o.id) ? { ...o, ref: given.get(o.id) as string } : o)) };
}

// ---- Roll-up ----

export interface Rollup {
  places: number; // capacity in units, added up
  used: number;
  beneficiaries: number;
}

// Rule: each place adds up the capacity and use of every beneficiary in it, in its groups and under it. A project adds up all of its places.
export function rollupOf(nodes: Node[], outcomes: Outcome[], fw: FrameworkTemplate[], outcomeAllocations: OutcomeAllocation[], commitments: Commitment[], policy?: Policy): { byNode: Map<string, Rollup>; byProject: Map<string, Rollup> } {
  const byNode = new Map<string, Rollup>();
  const byProject = new Map<string, Rollup>();
  const bump = (m: Map<string, Rollup>, key: string, cap: number, used: number) => {
    const r = m.get(key) ?? { places: 0, used: 0, beneficiaries: 0 };
    m.set(key, { places: r.places + cap, used: r.used + used, beneficiaries: r.beneficiaries + 1 });
  };
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentId]));
  for (const o of outcomes) {
    if (!o.projectId || !o.active) continue;
    const f = fillOf(o, fw, outcomeAllocations, commitments, policy);
    bump(byProject, o.projectId, capacityOf(o, fw), f.used); // everyone in the partner counts, allocated or not (DECISIONS 72)
    if (!o.nodeId) continue;
    // The place it belongs to, the groups it is in, and everything above them, each counted once.
    const ids = new Set<string>();
    for (const start of [o.nodeId, ...(o.groupIds ?? [])]) for (let id = start; id !== "" && parentOf.has(id); id = parentOf.get(id) as string) ids.add(id);
    for (const id of ids) bump(byNode, id, capacityOf(o, fw), f.used);
  }
  return { byNode, byProject };
}

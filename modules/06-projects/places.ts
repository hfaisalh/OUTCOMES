/**
 * places.ts
 *
 * What it does: the older beneficiary types, the places in a partner's structure, and the numbered records kept in them.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import { addOutcomes } from "../05-outcomes/outcomes.js";
import type { Outcome } from "../05-outcomes/outcomes.js";
import { clean, same, uniqueId } from "./model.js";
import type { BeneficiaryType, Changed, Node, Project } from "./model.js";
import { levelsBelow, withProject } from "./structure.js";

// ---- Beneficiary types ----

export function addType(projects: Project[], projectId: string, t: { name: string; levelId: string; frameworkId: string; groupingIds?: string[] }, fw: FrameworkTemplate[]): Changed<Project[]> {
  const p = projects.find((x) => x.id === projectId);
  if (!p) return { value: projects, error: "That project was not found." };
  const name = clean(t.name);
  if (name === "") return { value: projects, error: "Give the type a name, such as orphan or teacher." };
  if (p.types.some((x) => same(x.name, name))) return { value: projects, error: `There is already a type called "${name}".` };
  // Rule (DECISIONS 72): a type does not have to belong to a level. With none, its beneficiaries belong to the partner as a whole and can be allocated later.
  if (t.levelId !== "" && !p.levels.some((l) => l.id === t.levelId)) return { value: projects, error: "That level was not found." };
  if (!fw.some((f) => f.id === t.frameworkId)) return { value: projects, error: "Choose how it is sponsored." };
  // Rule (DECISIONS 71): a grouping is a level under the level the beneficiaries belong to, such as Class or House under Branch.
  const below = t.levelId === "" ? new Set<string>() : levelsBelow(p, t.levelId);
  const groupingIds = [...new Set(t.groupingIds ?? [])];
  if (t.levelId === "" && groupingIds.length > 0) return { value: projects, error: "Choose what they belong to first, since groups sit inside it." };
  const wrong = groupingIds.find((g) => !below.has(g));
  if (wrong) return { value: projects, error: `${p.levels.find((l) => l.id === wrong)?.name ?? "That level"} is not under ${p.levels.find((l) => l.id === t.levelId)?.name ?? "that level"}, so it cannot group them.` };
  const clash = p.types.find((x) => x.frameworkId === t.frameworkId);
  const type: BeneficiaryType = { id: uniqueId(name, new Set(p.types.map((x) => x.id))), name, levelId: t.levelId, frameworkId: t.frameworkId, ...(groupingIds.length ? { groupingIds } : {}) };
  const value = withProject(projects, projectId, (x) => ({ ...x, types: [...x.types, type] }));
  return clash ? { value, warning: `"${clash.name}" is sponsored the same way, so a gift could land on either. Give one of them its own framework (duplicate it) so gifts for each go to the right one.` } : { value };
}

export function removeType(projects: Project[], outcomes: Outcome[], projectId: string, typeId: string): Changed<Project[]> {
  if (outcomes.some((o) => o.projectId === projectId && o.typeId === typeId)) return { value: projects, error: "There are beneficiaries of this type. Remove them first." };
  return { value: withProject(projects, projectId, (x) => ({ ...x, types: x.types.filter((t) => t.id !== typeId) })) };
}

// ---- Places (nodes) ----

export function addNode(nodes: Node[], projects: Project[], projectId: string, levelId: string, parentId: string, name: string, fields: Record<string, string> = {}): Changed<Node[]> {
  const p = projects.find((x) => x.id === projectId);
  const level = p?.levels.find((l) => l.id === levelId);
  if (!p || !level) return { value: nodes, error: "Choose a level for the location." };
  const n = clean(name);
  if (n === "") return { value: nodes, error: "Give the location a name." };
  // Rule: a place sits under a place of the level above it, or directly under the project when its level is the first.
  const parent = nodes.find((x) => x.id === parentId && x.projectId === projectId);
  if (level.parentId === "" ? parentId !== "" : !parent || parent.levelId !== level.parentId) return { value: nodes, error: level.parentId === "" ? "A location at the first level sits directly under the project." : "Choose the location it sits under." };
  if (nodes.some((x) => x.projectId === projectId && x.parentId === parentId && x.levelId === levelId && same(x.name, n))) return { value: nodes, error: `There is already a location called "${n}" there.` };
  const node: Node = { id: uniqueId(`${projectId}-${n}`, new Set(nodes.map((x) => x.id))), projectId, levelId, parentId, name: n, fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [clean(k), clean(v)]).filter(([k]) => k !== "")) };
  return { value: [...nodes, node] };
}

// Rule: a place with places under it, or with beneficiaries in it, cannot be removed.
export function removeNode(nodes: Node[], outcomes: Outcome[], nodeId: string): Changed<Node[]> {
  if (nodes.some((x) => x.parentId === nodeId)) return { value: nodes, error: "Remove the locations under it first." };
  if (outcomes.some((o) => o.nodeId === nodeId || (o.groupIds ?? []).includes(nodeId))) return { value: nodes, error: "There are beneficiaries here. Remove them first." };
  return { value: nodes.filter((x) => x.id !== nodeId) };
}

export function setNodeField(nodes: Node[], nodeId: string, key: string, value: string): Node[] {
  const k = clean(key);
  if (k === "") return nodes;
  return nodes.map((x) => (x.id === nodeId ? { ...x, fields: { ...x.fields, [k]: clean(value) } } : x));
}

// The names from the project down to a place, for showing where something is.
export function pathOf(nodes: Node[], projects: Project[], nodeId: string): string[] {
  const names: string[] = [];
  let cur = nodes.find((x) => x.id === nodeId);
  const project = projects.find((p) => p.id === cur?.projectId);
  while (cur) {
    names.unshift(cur.name);
    cur = nodes.find((x) => x.id === cur?.parentId);
  }
  return project ? [project.name, ...names] : names;
}

// ---- Beneficiaries ----

// Rule (DECISIONS 71, 72): add numbered beneficiaries of a type to a partner. The place and the groups are optional, so beneficiaries can be added first and allocated later.
// When a place is given and the type belongs to a level, the place must be of that level. A group must be of a level the type is grouped by, inside that same place,
// with at most one group of each level. Groups need a place, since they are inside it.
export function addBeneficiaries(outcomes: Outcome[], projects: Project[], nodes: Node[], o: { projectId: string; nodeId: string; typeId: string; name: string; count: number; groupIds?: string[] }): Changed<Outcome[]> {
  const p = projects.find((x) => x.id === o.projectId);
  const type = p?.types.find((t) => t.id === o.typeId);
  if (!p || !type) return { value: outcomes, error: "Choose a type of beneficiary." };
  const node = o.nodeId === "" ? undefined : nodes.find((x) => x.id === o.nodeId && x.projectId === o.projectId);
  if (o.nodeId !== "" && !node) return { value: outcomes, error: "That location was not found." };
  if (node && type.levelId !== "" && node.levelId !== type.levelId) return { value: outcomes, error: `${type.name} beneficiaries belong to a ${p.levels.find((l) => l.id === type.levelId)?.name ?? "location"}, not a ${p.levels.find((l) => l.id === node.levelId)?.name ?? "this one"}. Choose a ${p.levels.find((l) => l.id === type.levelId)?.name ?? "location"}, or leave the location empty and set it later.` };
  const groupIds = [...new Set((o.groupIds ?? []).filter((g) => g !== ""))];
  if (groupIds.length > 0 && !node) return { value: outcomes, error: "Choose the location first, since a group is inside a location." };
  const seen = new Set<string>();
  for (const gid of groupIds) {
    const g = nodes.find((x) => x.id === gid && x.projectId === o.projectId);
    if (!node || !g || !(type.groupingIds ?? []).includes(g.levelId)) return { value: outcomes, error: `${g?.name ?? "That group"} is not one of the groups ${type.name} beneficiaries can be in.` };
    if (seen.has(g.levelId)) return { value: outcomes, error: `A beneficiary can be in only one ${p.levels.find((l) => l.id === g.levelId)?.name ?? "group"}.` };
    seen.add(g.levelId);
    let up = g.parentId;
    while (up !== "" && up !== node.id) up = nodes.find((x) => x.id === up)?.parentId ?? "";
    if (up !== node.id) return { value: outcomes, error: `${g.name} is not in ${node.name}.` };
  }
  const r = addOutcomes(outcomes, { name: o.name, count: o.count, type: type.name, cohort: node?.name ?? "", frameworkId: type.frameworkId });
  if (r.error) return r;
  const added = r.value.slice(outcomes.length).map((x) => ({ ...x, projectId: o.projectId, typeId: o.typeId, ...(node ? { nodeId: node.id } : {}), ...(groupIds.length ? { groupIds } : {}) }));
  return { value: [...outcomes, ...added] };
}

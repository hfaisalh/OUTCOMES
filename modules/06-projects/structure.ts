/**
 * structure.ts
 *
 * What it does: a partner's own structure: adding partners, matching a CRM name, and its levels.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import { MAX_LEVELS, clean, same, uniqueId } from "./model.js";
import type { Changed, Level, Node, Project } from "./model.js";

// ---- Projects ----

export function addProject(projects: Project[], name: string, aliases: string[] = []): Changed<Project[]> {
  const n = clean(name);
  if (n === "") return { value: projects, error: "Give the project a name." };
  if (projects.some((p) => same(p.name, n))) return { value: projects, error: `There is already a project called "${n}".` };
  const project: Project = { id: uniqueId(n, new Set(projects.map((p) => p.id))), name: n, status: "pending", aliases: aliases.map(clean).filter((a) => a !== ""), levels: [], types: [] };
  return { value: [...projects, project] };
}

// Rule (DECISIONS 68): a gift's project name goes to every partner that has it as a name or an alias, ignoring capitals. More than one partner may answer to a name. None means a general gift.
export function matchProjects(projects: Project[], crmName: string): Project[] {
  const n = clean(crmName);
  if (n === "") return [];
  return projects.filter((p) => same(p.name, n) || p.aliases.some((a) => same(a, n)));
}
export const matchProject = (projects: Project[], crmName: string): Project | undefined => matchProjects(projects, crmName)[0];

export const withProject = (projects: Project[], id: string, change: (p: Project) => Project): Project[] => projects.map((p) => (p.id === id ? change(p) : p));

// ---- Levels ----

export function addLevel(projects: Project[], projectId: string, name: string, parentId: string): Changed<Project[]> {
  const p = projects.find((x) => x.id === projectId);
  if (!p) return { value: projects, error: "That project was not found." };
  const n = clean(name);
  if (n === "") return { value: projects, error: "Give the level a name." };
  if (p.levels.some((l) => same(l.name, n))) return { value: projects, error: `There is already a level called "${n}".` };
  if (parentId !== "" && !p.levels.some((l) => l.id === parentId)) return { value: projects, error: "The level it sits under was not found." };
  if (p.levels.length >= MAX_LEVELS) return { value: projects, error: `A project can have at most ${MAX_LEVELS} levels.` };
  const level: Level = { id: uniqueId(n, new Set(p.levels.map((l) => l.id))), name: n, parentId };
  return { value: withProject(projects, projectId, (x) => ({ ...x, levels: [...x.levels, level] })) };
}

// The levels under a level, all the way down.
export function levelsBelow(p: Project, levelId: string): Set<string> {
  const out = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const l of p.levels) if (!out.has(l.id) && (l.parentId === levelId || out.has(l.parentId))) { out.add(l.id); grew = true; }
  }
  return out;
}

// Rule: a level that is in use (it has places, a level under it, or a type that uses it) cannot be removed.
export function removeLevel(projects: Project[], nodes: Node[], projectId: string, levelId: string): Changed<Project[]> {
  const p = projects.find((x) => x.id === projectId);
  if (!p) return { value: projects, error: "That project was not found." };
  if (p.levels.some((l) => l.parentId === levelId)) return { value: projects, error: "Remove the levels under it first." };
  if (p.types.some((t) => t.levelId === levelId || (t.groupingIds ?? []).includes(levelId))) return { value: projects, error: "A type of beneficiary uses this level. Change or remove the type first." };
  if (nodes.some((nd) => nd.projectId === projectId && nd.levelId === levelId)) return { value: projects, error: "There are locations at this level. Remove them first." };
  return { value: withProject(projects, projectId, (x) => ({ ...x, levels: x.levels.filter((l) => l.id !== levelId) })) };
}

// Rule (DECISIONS 71): put a level under another one, or at the top. It cannot go under itself or under a level below it, and a level with places cannot move, because its places hang under places of the old parent.
export function moveLevel(projects: Project[], nodes: Node[], projectId: string, levelId: string, parentId: string): Changed<Project[]> {
  const p = projects.find((x) => x.id === projectId);
  const level = p?.levels.find((l) => l.id === levelId);
  if (!p || !level) return { value: projects, error: "That level was not found." };
  if (parentId !== "" && !p.levels.some((l) => l.id === parentId)) return { value: projects, error: "The level to put it under was not found." };
  if (parentId === levelId || levelsBelow(p, levelId).has(parentId)) return { value: projects, error: "A level cannot go under itself or under a level below it." };
  if (level.parentId === parentId) return { value: projects };
  if (nodes.some((nd) => nd.projectId === projectId && nd.levelId === levelId)) return { value: projects, error: "There are locations at this level, so it cannot move. Remove them first." };
  return { value: withProject(projects, projectId, (x) => ({ ...x, levels: x.levels.map((l) => (l.id === levelId ? { ...l, parentId } : l)) })) };
}

// The levels from the top down, each with how deep it is, children after their parent. Used to show the levels and to offer them in lists.
export function levelTree(p: Project): { level: Level; depth: number }[] {
  const out: { level: Level; depth: number }[] = [];
  const walk = (parent: string, depth: number) => p.levels.filter((l) => l.parentId === parent).forEach((l) => { out.push({ level: l, depth }); walk(l.id, depth + 1); });
  walk("", 0);
  return out;
}
export const orderedLevels = (p: Project): Level[] => levelTree(p).map((x) => x.level);

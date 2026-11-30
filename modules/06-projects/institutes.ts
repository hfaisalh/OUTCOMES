/**
 * institutes.ts
 *
 * What it does: names an institute (a home, a school, a Hifz centre) across projects (DECISIONS 375). An institute is a top cluster. Another cluster, or an outcome, can say it takes place there, so everything received at one place can be added up.
 * Who calls it: the cluster window, the Outcomes page and modules/09-allocation/received.ts. Depends on: the project and cluster types. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the projects in; institute keys ("projectId/clusterId") and their names out.
 *
 * Rules:
 * - Rule: a sub cluster belongs to its top cluster.
 * - Rule: a top cluster that says it takes place at another institute counts there, not as its own place. A pointer to a cluster that no longer exists is ignored.
 */

import type { GiftProject } from "./projects.js";

export const siteKey = (projectId: string, clusterId: string): string => `${projectId}/${clusterId}`;

const topOf = (g: GiftProject, clusterId: string) => {
  const byId = new Map((g.clusters ?? []).map((c) => [c.id, c]));
  let top = byId.get(clusterId);
  for (let n = 0; top && top.parentId !== "" && byId.has(top.parentId) && n < byId.size; n++) top = byId.get(top.parentId);
  return top;
};

// Every institute there is, for the "Takes place at" and "Delivered at" lists.
export function siteOptions(giftProjects: GiftProject[]): { key: string; name: string }[] {
  return giftProjects.flatMap((g) => (g.clusters ?? []).filter((c) => c.parentId === "").map((c) => ({ key: siteKey(g.id, c.id), name: `${c.name} (${g.name})` }))).sort((a, b) => a.name.localeCompare(b.name));
}

// Where something in a cluster takes place: the institute its top cluster points at, else its top cluster. "" when the cluster is not known.
export function siteOfCluster(giftProjects: GiftProject[], projectId: string, clusterId: string): string {
  const g = giftProjects.find((x) => x.id === projectId);
  const top = g ? topOf(g, clusterId) : undefined;
  if (!g || !top) return "";
  const points = top.atSite ?? "";
  return points !== "" && siteOptions(giftProjects).some((s) => s.key === points) ? points : siteKey(g.id, top.id);
}

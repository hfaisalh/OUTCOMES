/**
 * runner.ts
 *
 * What it does: says which partner runs the place a beneficiary is enrolled in (DECISIONS 373). One child can live in a home run by one partner and study Hifz at an institute run by another, so the partner belongs to the institute (the top cluster) and not to the child.
 * Who calls it: assignment (a partner's room), allocation (which gift may support which child), the waiting list and the partner portal (who sees whom). Depends on: the project and cluster types only.
 * Data flow: a project, the cluster of an enrolment and the partner the record came from in; one partner id out, "" when no partner can be said. Pure: no database, no screen (CLAUDE.md rule 4).
 *
 * Rules:
 * - Rule: the top cluster names the partner that runs it, and its sub clusters follow it.
 * - Rule: with none named, a project with one partner is run by that partner.
 * - Rule: with none named and several partners, the partner the record came from runs it, when it is one of the project's partners (how it worked before).
 * - Rule: a named partner that is no longer one of the project's partners gives "": nobody is guessed in its place.
 */

import type { GiftProject } from "./projects.js";

export function runnerOf(g: Pick<GiftProject, "partnerIds" | "clusters"> | undefined, clusterId: string, recordPartnerId: string): string {
  if (!g) return "";
  const byId = new Map((g.clusters ?? []).map((c) => [c.id, c]));
  let top = byId.get(clusterId);
  for (let n = 0; top && top.parentId !== "" && byId.has(top.parentId) && n < byId.size; n++) top = byId.get(top.parentId);
  const named = top?.partnerId ?? "";
  if (named !== "") return g.partnerIds.includes(named) ? named : "";
  if (g.partnerIds.length === 1) return g.partnerIds[0] as string;
  return g.partnerIds.includes(recordPartnerId) ? recordPartnerId : "";
}

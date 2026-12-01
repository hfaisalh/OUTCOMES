/**
 * allocation-summary.ts
 *
 * What it does: the older allocation summary, placing a gift by hand, and records made before partners existed.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import type { FrameworkTemplate } from "../02-project-rules/categories.js";
import type { Commitment } from "../04b-commitments/commitments.js";
import { asksToBeAllocated, autoAllocate, capacityOf, fillOf, inGrace, pickOutcome, releaseDue, takesCapacity } from "../05-outcomes/outcomes.js";
import type { AllocOptions, Outcome, OutcomeAllocation, Policy } from "../05-outcomes/outcomes.js";
import type { Changed, Node, Project } from "./model.js";

// ---- The allocation summary (the sheet's Step 1, 3, 5 and 6 for every project, DECISIONS 66) ----

export interface ProjectSummary {
  projectId: string; // "" for beneficiaries that belong to no project (made before projects existed)
  name: string;
  beneficiaries: number; // active ones
  capacity: number; // units
  used: number; // sponsored units
  free: number; // units with no sponsor
  inGrace: number; // allocated commitments that are behind but still inside the grace days
  releaseDue: number; // allocated commitments unpaid beyond the grace days, waiting for a manager to approve the release
  waitingParts: number; // parts of gifts directed to this project that have no place yet
}

export interface AllocationSummary {
  rows: ProjectSummary[];
  generalWaiting: { gifts: number; parts: number }; // gifts that can go to any project and have no place yet
  waitingGifts: number; // every gift that holds capacity and has no place
}

/**
 * Rule: for each project, how many beneficiaries and units there are, how many are sponsored and free, how many sponsors are inside the buffer,
 * and the parts of gifts directed to it that wait. Surplus or deficit is free minus waiting (the sheet's Step 6). A gift that names no known
 * project is general and counted on its own line, since it can go anywhere.
 */
export function allocationSummary(projects: Project[], outcomes: Outcome[], fw: FrameworkTemplate[], outcomeAllocations: OutcomeAllocation[], commitments: Commitment[], opts: AllocOptions): AllocationSummary {
  const allocated = new Set(outcomeAllocations.map((a) => a.commitmentKey));
  const waiting = commitments.filter((c) => asksToBeAllocated(c, fw, opts.policy) && !allocated.has(c.subscriptionId));
  const projectOfOutcome = new Map(outcomes.map((o) => [o.id, o.projectId ?? ""]));
  const byId = new Map(commitments.map((c) => [c.subscriptionId, c]));
  const keys = [...projects.map((p) => p.id), ...(outcomes.some((o) => !o.projectId) ? [""] : [])];
  const rows = keys.map((id): ProjectSummary => {
    const mine = outcomes.filter((o) => (o.projectId ?? "") === id && o.active);
    let capacity = 0;
    let used = 0;
    for (const o of mine) {
      capacity += capacityOf(o, fw);
      used += fillOf(o, fw, outcomeAllocations, commitments, opts.policy).used;
    }
    const mineAllocs = outcomeAllocations.filter((a) => projectOfOutcome.get(a.outcomeId) === id && byId.has(a.commitmentKey));
    const buffered = mineAllocs.filter((a) => opts.policy && inGrace(byId.get(a.commitmentKey) as Commitment, opts.policy)).length;
    const dueRelease = mineAllocs.filter((a) => opts.policy && releaseDue(byId.get(a.commitmentKey) as Commitment, opts.policy)).length;
    const waitingParts = waiting.filter((c) => id !== "" && (opts.projectIdsFor?.(c.projectName) ?? []).includes(id)).reduce((n, c) => n + c.partsPerInstalment, 0); // a gift directed to more than one partner counts for each
    return { projectId: id, name: id === "" ? "Not in a project" : (projects.find((p) => p.id === id)?.name ?? id), beneficiaries: mine.length, capacity, used, free: Math.max(capacity - used, 0), inGrace: buffered, releaseDue: dueRelease, waitingParts };
  });
  const general = waiting.filter((c) => (opts.projectIdsFor?.(c.projectName) ?? []).length === 0);
  return { rows, generalWaiting: { gifts: general.length, parts: general.reduce((n, c) => n + c.partsPerInstalment, 0) }, waitingGifts: waiting.length };
}

// ---- Placing a gift by hand into a place ----

// The place and every place under it.
export function placesUnder(nodes: Node[], nodeId: string): Set<string> {
  const out = new Set<string>([nodeId]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const n of nodes) if (!out.has(n.id) && out.has(n.parentId)) { out.add(n.id); grew = true; }
  }
  return out;
}

/**
 * Rule: a person drops a gift on a place. It goes to a beneficiary in that place, or under it, that uses the gift's framework and has room,
 * chosen the same way as automatic allocation. A gift already allocated is moved. A person may place a directed gift outside its project:
 * that is their decision.
 */
export function allocateInNode(outcomeAllocations: OutcomeAllocation[], commitments: Commitment[], outcomes: Outcome[], nodes: Node[], fw: FrameworkTemplate[], commitmentKey: string, nodeId: string, at: string, policy?: Policy): Changed<OutcomeAllocation[]> {
  const node = nodes.find((x) => x.id === nodeId);
  if (!node) return { value: outcomeAllocations, error: "That location was not found." };
  const under = placesUnder(nodes, nodeId);
  // A beneficiary is in a place when it belongs to it, or to a group of it, or is in the place or group dropped on.
  return allocateAmong(outcomeAllocations, commitments, outcomes, fw, commitmentKey, (o) => (o.nodeId !== undefined && under.has(o.nodeId)) || (o.groupIds ?? []).some((g) => under.has(g)), node.name, at, policy);
}

// Rule (DECISIONS 73): a person drops a gift on a partner as a whole, for beneficiaries that are not allocated in a branch or group. It goes to one of that partner's beneficiaries with room.
export function allocateInPartner(outcomeAllocations: OutcomeAllocation[], commitments: Commitment[], outcomes: Outcome[], projects: Project[], fw: FrameworkTemplate[], commitmentKey: string, projectId: string, at: string, policy?: Policy): Changed<OutcomeAllocation[]> {
  const p = projects.find((x) => x.id === projectId);
  if (!p) return { value: outcomeAllocations, error: "That partner was not found." };
  return allocateAmong(outcomeAllocations, commitments, outcomes, fw, commitmentKey, (o) => o.projectId === projectId, p.name, at, policy);
}

// The shared part: put one gift into one of the beneficiaries that fit, chosen as in automatic allocation. A gift already allocated is moved.
function allocateAmong(outcomeAllocations: OutcomeAllocation[], commitments: Commitment[], outcomes: Outcome[], fw: FrameworkTemplate[], commitmentKey: string, fits: (o: Outcome) => boolean, where: string, at: string, policy?: Policy): Changed<OutcomeAllocation[]> {
  const c = commitments.find((x) => x.subscriptionId === commitmentKey);
  if (!c) return { value: outcomeAllocations, error: "That gift was not found." };
  if (!asksToBeAllocated(c, fw, policy)) return { value: outcomeAllocations, error: "That gift no longer asks to be allocated: it is cancelled, fully paid, or unpaid beyond the grace days." };
  const candidates = outcomes.filter((o) => o.active && o.frameworkId === c.frameworkId && fits(o));
  const others = outcomeAllocations.filter((a) => a.commitmentKey !== commitmentKey);
  const live = new Set(commitments.filter((x) => takesCapacity(x, fw)).map((x) => x.subscriptionId));
  const used = new Map<string, number>();
  for (const a of others) if (live.has(a.commitmentKey)) used.set(a.outcomeId, (used.get(a.outcomeId) ?? 0) + a.parts);
  const target = pickOutcome(candidates, fw, used, c.partsPerInstalment);
  if (!target) return { value: outcomeAllocations, error: `${where} has no room for ${c.partsPerInstalment} part${c.partsPerInstalment === 1 ? "" : "s"} of this kind.` };
  return { value: [...others, { commitmentKey, outcomeId: target.id, parts: c.partsPerInstalment, how: "manual", at }] };
}

// ---- Beneficiaries made before partners existed (DECISIONS 73) ----

export const isLegacy = (o: Outcome): boolean => o.projectId === undefined;

// Rule: move every beneficiary that belongs to no partner into one, keeping what is allocated to them. They keep their framework and name.
export function adoptLegacy(outcomes: Outcome[], projects: Project[], projectId: string): Changed<Outcome[]> & { moved: number } {
  if (!projects.some((p) => p.id === projectId)) return { value: outcomes, error: "Choose a partner.", moved: 0 };
  const moved = outcomes.filter(isLegacy).length;
  return { value: outcomes.map((o) => (isLegacy(o) ? { ...o, projectId } : o)), moved };
}

// Rule: remove every beneficiary that belongs to no partner, and release the gifts that were allocated to them, so the next allocation places those gifts again.
export function clearLegacy(outcomes: Outcome[], outcomeAllocations: OutcomeAllocation[]): { outcomes: Outcome[]; outcomeAllocations: OutcomeAllocation[]; removed: number; released: number } {
  const gone = new Set(outcomes.filter(isLegacy).map((o) => o.id));
  const kept = outcomeAllocations.filter((a) => !gone.has(a.outcomeId));
  return { outcomes: outcomes.filter((o) => !gone.has(o.id)), outcomeAllocations: kept, removed: gone.size, released: outcomeAllocations.length - kept.length };
}

// Where automatic allocation would put each waiting gift, shown as a suggestion. Nothing is changed.
export function suggestions(commitments: Commitment[], outcomes: Outcome[], fw: FrameworkTemplate[], outcomeAllocations: OutcomeAllocation[], opts: AllocOptions): Map<string, string> {
  const before = new Set(outcomeAllocations.map((a) => a.commitmentKey));
  const r = autoAllocate(commitments, outcomes, fw, outcomeAllocations, "", opts);
  return new Map(r.outcomeAllocations.filter((a) => !before.has(a.commitmentKey)).map((a) => [a.commitmentKey, a.outcomeId]));
}

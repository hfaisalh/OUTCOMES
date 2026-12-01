/**
 * approval.ts
 *
 * What it does: the funder's approval of a proposal and of each amendment (DECISIONS 414). MWF sends a version to the funder with the list of what it changes; the funder's answer is recorded.
 * Who calls it: actions.ts and the tests. Depends on: types.ts and proposals.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a version goes to the funder only with at least one change in it, and only once it has a line (the first version) or a change (an amendment).
 * - Rule: while a version is with the funder nothing can change, so the funder approves exactly what was sent.
 * - Rule: the funder approves or declines. A declined version can be put right and sent again. Only approved lines count: towards what is agreed, for price requests and for release.
 * - Rule: the notice lists every change in plain words, so the funder sees what is new without reading the whole proposal again.
 */

import { latest, proposalOf, put } from "./proposals.js";
import type { Done, Proposal, Proposals } from "./types.js";

// --- Send to the funder ---
export function sendVersion(ps: Proposals, id: string, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const v = latest(p);
  if (v.status === "sent") return { error: "This version is already with the funder." };
  if (v.status === "approved") return { error: "Nothing has changed since the funder approved it." };
  if (v.changes.length === 0 || (v.n === 1 && p.lines.length === 0)) return { error: "Add at least one line before sending it to the funder." };
  const versions = p.versions.map((x) => (x.n === v.n ? { ...x, status: "sent" as const, sentAt: at } : x));
  return { value: put(ps, { ...p, versions, log: [...p.log, { at, by, text: `${v.n === 1 ? "Proposal" : `Amendment ${v.n - 1}`} sent to the funder.` }] }) };
}

// --- The funder's answer, recorded by MWF ---
export function recordDecision(ps: Proposals, id: string, approve: boolean, note: unknown, by: string, at: string): Done<Proposals> {
  const p = proposalOf(ps, id);
  if (!p) return { error: "That proposal was not found." };
  const v = latest(p);
  if (v.status !== "sent") return { error: "Send it to the funder first." };
  const why = String(note ?? "").trim().slice(0, 300);
  if (!approve && why === "") return { error: "Say why the funder declined, so it can be put right." };
  const versions = p.versions.map((x) => (x.n === v.n ? { ...x, status: approve ? ("approved" as const) : ("declined" as const), decidedAt: at, decidedBy: by, ...(why ? { note: why } : {}) } : x));
  const name = v.n === 1 ? "Proposal" : `Amendment ${v.n - 1}`;
  return { value: put(ps, { ...p, versions, log: [...p.log, { at, by, text: `${name} ${approve ? "approved" : "declined"} by the funder${why ? `: ${why}` : ""}.` }] }) };
}

// --- The notice ---
// The words of the notice to the funder: the proposal, the version and every change in it.
export function noticeText(p: Proposal, funderName: string): string {
  const v = latest(p);
  const head = v.n === 1 ? `Proposal ${p.id}, ${p.name}, for ${funderName}.` : `Amendment ${v.n - 1} to proposal ${p.id}, ${p.name}, for ${funderName}.`;
  return [head, "", v.n === 1 ? "What we propose:" : "What changes:", ...v.changes.map((c) => `- ${c}`), "", "Please confirm that you approve this."].join("\n");
}

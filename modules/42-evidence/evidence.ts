/**
 * evidence.ts
 *
 * What it does: the evidence checklist of a project (DECISIONS 534): the set of things a projects team collects for every piece of work (photos, videos, bills, proposal, budget, report, handover letter), and for each whether it is in, still owed, or not needed here.
 * Who calls it: the server (modules/00-platform/outcomes/evidence.ts) for evd-set, the Reports tab (app/projects/evidence-strip.ts), the completion report and the tests. Depends on: nothing. Pure functions: no database, no screen.
 * Data flow: the saved marks and a request -> the new marks and a message, or a refusal in words.
 *
 * Rules:
 * - Rule: the set is the same for every project, so every project is judged by the same list. A thing that does not apply is marked "not needed", never left to look owed.
 * - Rule: everything starts as owed. Marking it in, or not needed, records who said so and when.
 * - Rule: the checklist says a thing is in. Where it is kept is the link on an update or a distribution, or the project's Evidence folder.
 */

export const EVIDENCE_SET = [
  { id: "photos", label: "Photos" }, { id: "videos", label: "Videos" }, { id: "bills", label: "Bills" }, { id: "proposal", label: "Proposal" },
  { id: "budget", label: "Budget" }, { id: "report", label: "Report" }, { id: "handover", label: "Handover letter" },
] as const;
export type EvidenceId = (typeof EVIDENCE_SET)[number]["id"];
export type EvidenceState = "in" | "owed" | "na";
export interface Mark { state: "in" | "na"; by: string; at: string } // owed is the absence of a mark
export type Evidence = Record<string, Partial<Record<EvidenceId, Mark>>>; // by project id
export type Done = { value: Evidence; message: string } | { error: string };

const isKind = (v: unknown): v is EvidenceId => EVIDENCE_SET.some((e) => e.id === v);
export const labelOf = (id: EvidenceId): string => EVIDENCE_SET.find((e) => e.id === id)?.label ?? id;
export const stateOf = (e: Evidence, projectId: string, id: EvidenceId): EvidenceState => e[projectId]?.[id]?.state ?? "owed";

export function setEvidence(e: Evidence, b: Record<string, unknown>, by: string, at: string, projectIds: ReadonlySet<string>): Done {
  const projectId = typeof b["projectId"] === "string" ? b["projectId"] : "", kind = b["kind"], state = b["state"];
  if (!projectIds.has(projectId)) return { error: "That project was not found." };
  if (!isKind(kind)) return { error: "That is not on the evidence list." };
  if (state !== "in" && state !== "owed" && state !== "na") return { error: "Say whether it is in, owed or not needed." };
  const mine = { ...(e[projectId] ?? {}) };
  if (state === "owed") delete mine[kind]; else mine[kind] = { state, by, at };
  return { value: { ...e, [projectId]: mine }, message: `${labelOf(kind)}: ${state === "in" ? "in" : state === "na" ? "not needed" : "owed"}.` };
}

// --- Reading ---
export interface EvidenceSummary { in: string[]; owed: string[]; na: string[]; words: string }
// What is in, owed and not needed for a project, by label, with one line of words: "4 of 6 in, 2 owed".
export function evidenceOf(e: Evidence, projectId: string): EvidenceSummary {
  const by = (s: EvidenceState): string[] => EVIDENCE_SET.filter((x) => stateOf(e, projectId, x.id) === s).map((x) => x.label);
  const got = by("in"), owed = by("owed"), na = by("na"), needed = got.length + owed.length;
  return { in: got, owed, na, words: needed === 0 ? "No evidence is needed" : owed.length === 0 ? `All ${needed} in` : `${got.length} of ${needed} in, ${owed.length} owed` };
}

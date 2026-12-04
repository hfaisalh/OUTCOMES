/**
 * checks.ts
 *
 * What it does: the rules of the testing checklist a sandbox carries (DECISIONS 510). A check is one thing to try and what should be seen.
 * A person marks it Works or Problem. When a check is changed (because what it tests was changed), its mark no longer counts and it asks to be checked again.
 * Who calls it: the server (modules/00-platform/outcomes/testing.ts) and the page (app/testing/testing-page.ts). The checks themselves are in checks-setup.ts and checks-work.ts.
 * Depends on: nothing. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a mark belongs to the check as it was worded when it was made. The stamp is worked out from the check's words and its revision, so changing either one clears the mark.
 * - Rule (for whoever changes OUTCOMES): when a piece of work changes what a check tests, raise that check's `rev` by one in the same commit, even if its words stay the same.
 * - Rule: groups come in the order the work depends on, and so do the checks inside a group. A check that needs another says so.
 * - Rule: only a sandbox carries marks. The checklist is about invented data.
 */

// --- The shape ---
export interface Check {
  id: string; // never changes and is never reused, for example "gifts-3"
  title: string; // what is being checked, in a few words
  steps: string; // what to do
  see: string; // what should happen
  rev?: number; // raised when what the check tests was changed, so it is asked again
  since?: string; // DD/MM/YY the check was added or last changed, shown so new work is easy to find
  needs?: string; // a check to do first, by id
  where?: "stage"; // cannot be tried in a sandbox: it needs the real CRM. Shown, with the reason
}
export interface Group { id: string; name: string; about: string; checks: Check[] }

export type Result = "works" | "problem";
export interface Mark { stamp: string; result: Result; note: string; by: string; at: string }
export type Marks = Record<string, Mark>;
export type CheckState = "todo" | "works" | "problem" | "again";

// --- The stamp ---
/** A short fingerprint of a check as it stands. Not a secret: it only has to change when the words or the revision do. */
export function stampOf(c: Check): string {
  const text = `${c.rev ?? 0}|${c.title}|${c.steps}|${c.see}`;
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// --- Where a check stands ---
export function stateOf(c: Check, marks: Marks): CheckState {
  const m = marks[c.id];
  if (!m) return "todo";
  return m.stamp !== stampOf(c) ? "again" : m.result;
}
export const STATE_WORDS: Record<CheckState, string> = { todo: "To check", works: "Works", problem: "Problem", again: "Changed: check again" };

export interface Progress { total: number; works: number; problem: number; again: number; todo: number }
export function progressOf(checks: readonly Check[], marks: Marks): Progress {
  const p: Progress = { total: checks.length, works: 0, problem: 0, again: 0, todo: 0 };
  for (const c of checks) p[stateOf(c, marks)]++;
  return p;
}

// --- Marking ---
type Done = { value: Marks; message: string } | { error: string };
/** The requests the page makes: qa-mark { id, result, note } and qa-unmark { id }. Null for any other request. */
export function applyTestingAction(marks: Marks, all: readonly Check[], body: Record<string, unknown>, by: string, at: string): Done | null {
  const action = body["action"];
  if (action !== "qa-mark" && action !== "qa-unmark") return null;
  const c = all.find((x) => x.id === body["id"]);
  if (!c) return { error: "That check was not found. Reload the page: the checklist may have changed." };
  if (action === "qa-unmark") { const { [c.id]: _gone, ...rest } = marks; return { value: rest, message: "Mark taken off." }; }
  const result = body["result"] === "problem" ? "problem" : body["result"] === "works" ? "works" : "";
  if (result === "") return { error: "Say whether it works or there is a problem." };
  const note = String(body["note"] ?? "").trim().slice(0, 500);
  if (result === "problem" && note === "") return { error: "Say what went wrong, in a few words, so it can be put right." };
  return { value: { ...marks, [c.id]: { stamp: stampOf(c), result, note, by, at } }, message: result === "works" ? "Marked as working." : "Marked as a problem." };
}

/** Marks for checks that no longer exist are dropped, so the saved list never grows without end. */
export const keepKnown = (marks: Marks, all: readonly Check[]): Marks => { const ids = new Set(all.map((c) => c.id)); return Object.fromEntries(Object.entries(marks).filter(([id]) => ids.has(id))); };

/** The problems, as text a person can copy and send. */
export function problemsText(groups: readonly Group[], marks: Marks): string {
  const lines: string[] = [];
  for (const g of groups) for (const c of g.checks) if (stateOf(c, marks) === "problem") lines.push(`${g.name}: ${c.title} (${c.id})\n  ${marks[c.id]!.note}\n  Marked by ${marks[c.id]!.by}, ${marks[c.id]!.at.slice(0, 10)}`);
  return lines.join("\n\n");
}

/**
 * testing-page.ts
 *
 * What it does: the Testing checklist page of a sandbox (DECISIONS 510): every check, grouped by the menu and in the order the work depends on, with what to do, what should be seen, and where each stands (to check, works, problem, changed so check again).
 * Who calls it: app/draw/page-body.ts. Depends on: the checks and rules in modules/35-testing, the date helper and esc. Pure: the marks and the page's own state in, HTML out. The buttons are handled in testing-events.ts.
 * Layout: a summary with progress and filters across the top; then one folding section a group. On a wide screen a check is two columns (what to do, what you should see) with its buttons on the right; on a phone they stack.
 * UX: state is said in words and by a symbol, never colour alone; a group opens by itself when it still has something to do; a problem needs a few words; new work carries its date so it is easy to find.
 */

import { GROUPS } from "../../modules/35-testing/all-checks";
import { progressOf, stateOf, STATE_WORDS, type Check, type CheckState, type Group, type Marks } from "../../modules/35-testing/checks";
import { shortDate } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { REQ } from "../shared/required-mark";

// The page's own state: which checks are shown, which check a problem is being written for, and what the server refused.
export type Show = "all" | "left" | "new" | "problem";
export interface TestingUi { show: Show; noting: string; error: string; closed: string[] }
export const testingUi: TestingUi = { show: "left", noting: "", error: "", closed: [] };

const SYMBOL: Record<CheckState, string> = { todo: "○", works: "✓", problem: "!", again: "↻" };
const shown = (c: Check, st: CheckState, show: Show): boolean => show === "all" || (show === "left" && st !== "works") || (show === "new" && c.since !== undefined) || (show === "problem" && st === "problem");

// --- One check ---
function checkHtml(c: Check, marks: Marks, ui: TestingUi, titles: Map<string, string>): string {
  const st = stateOf(c, marks), m = marks[c.id];
  const meta = [c.since ? `<span class="qa-new">New or changed ${esc(c.since)}</span>` : "", c.needs ? `<span class="muted">Do first: ${esc(titles.get(c.needs) ?? c.needs)}</span>` : "", c.where === "stage" ? `<span class="pill unrouted">Stage only</span>` : ""].filter((x) => x).join(" ");
  const last = m ? `<p class="muted qa-last">${st === "again" ? "This check changed since it was marked. " : ""}${m.result === "works" ? "Marked as working" : "Marked as a problem"} by ${esc(m.by)}, ${esc(shortDate(m.at))}.${m.note ? ` "${esc(m.note)}"` : ""}</p>` : "";
  const acts = ui.noting === c.id
    ? `<form class="qa-note" data-qa-form="problem" data-id="${esc(c.id)}"><label><span>What went wrong? ${REQ}</span><textarea name="note" rows="2" required maxlength="500" placeholder="What you did, and what you saw instead"></textarea></label><span class="actions"><button type="submit" class="danger">Save the problem</button><button type="button" data-qa="cancel">Cancel</button></span></form>`
    : `<span class="actions qa-acts"><button type="button" data-qa="works" data-id="${esc(c.id)}"${st === "works" ? ' aria-pressed="true" class="on"' : ""}>Works</button><button type="button" data-qa="note" data-id="${esc(c.id)}"${st === "problem" ? ' aria-pressed="true" class="on"' : ""}>Problem</button>${m ? `<button type="button" class="linkbtn" data-qa="unmark" data-id="${esc(c.id)}">Clear</button>` : ""}</span>`;
  return `<li class="qa-check qa-${st}" id="qa-${esc(c.id)}"><div class="qa-head"><span class="qa-state" title="${STATE_WORDS[st]}"><span aria-hidden="true">${SYMBOL[st]}</span><span class="sr-only">${STATE_WORDS[st]}:</span></span><h3>${esc(c.title)}</h3><span class="qa-word">${STATE_WORDS[st]}</span></div>
    ${meta ? `<p class="qa-meta">${meta}</p>` : ""}
    <div class="qa-body"><div><h4>Do this</h4><p>${esc(c.steps)}</p></div><div><h4>You should see</h4><p>${esc(c.see)}</p></div><div class="qa-side">${acts}</div></div>${last}</li>`;
}

// --- One group ---
function groupHtml(g: Group, marks: Marks, ui: TestingUi, titles: Map<string, string>): string {
  const p = progressOf(g.checks, marks);
  const list = g.checks.filter((c) => shown(c, stateOf(c, marks), ui.show));
  if (list.length === 0) return "";
  const left = p.total - p.works;
  const open = !ui.closed.includes(g.id);
  return `<details class="card qa-group" data-qa-group="${esc(g.id)}"${open ? " open" : ""}><summary><h2>${esc(g.name)}</h2><span class="pill ${left === 0 ? "ready" : p.problem ? "unrouted" : ""}">${p.works} of ${p.total} working${p.problem ? `, ${p.problem} with a problem` : ""}${p.again ? `, ${p.again} to check again` : ""}</span></summary>
    <p class="muted">${esc(g.about)}</p><ol class="qa-list">${list.map((c) => checkHtml(c, marks, ui, titles)).join("")}</ol></details>`;
}

// --- The page ---
export function testingPage(v: View, ui: TestingUi): string {
  const marks = v.qaMarks ?? {};
  const all = GROUPS.flatMap((g) => g.checks);
  const p = progressOf(all, marks);
  const titles = new Map(all.map((c) => [c.id, c.title]));
  const pct = p.total ? Math.round((p.works / p.total) * 100) : 0;
  const tab = (id: Show, label: string, n: number): string => `<button type="button" data-qa="show" data-show="${id}" class="${ui.show === id ? "on" : ""}" aria-pressed="${ui.show === id}">${label} <span class="cnt">${n}</span></button>`;
  const groups = GROUPS.map((g) => groupHtml(g, marks, ui, titles)).join("");
  return `<h1>Testing checklist</h1>
    <p class="sub">Everything to try in this sandbox, in the order the work depends on: do a group from the top, and the groups from first to last. Mark each check Works or Problem. When a check is changed because what it tests was changed, its mark is cleared and it asks to be checked again.</p>
    ${ui.error ? `<div class="note warnnote" role="alert">${esc(ui.error)}</div>` : ""}
    <div class="card qa-sum"><div class="qa-figs"><div><b>${p.works}</b><span>working</span></div><div><b>${p.todo}</b><span>to check</span></div><div><b>${p.again}</b><span>changed, check again</span></div><div><b>${p.problem}</b><span>with a problem</span></div></div>
      <div class="qa-bar" role="img" aria-label="${pct}% of ${p.total} checks working"><span style="width:${pct}%"></span></div>
      <div class="tabrow"><div class="tabs">${tab("left", "Still to do", p.total - p.works)}${tab("new", "New or changed", all.filter((c) => c.since).length)}${tab("problem", "Problems", p.problem)}${tab("all", "All", p.total)}</div>
        <span class="actions">${p.problem ? `<button type="button" data-qa="copy">Copy the problems</button>` : ""}</span></div></div>
    ${groups || `<div class="empty">${ui.show === "problem" ? "No problems marked." : ui.show === "left" ? "Everything is marked as working." : "Nothing to show."}</div>`}`;
}

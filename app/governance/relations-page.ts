/**
 * relations-page.ts
 *
 * What it does: the Relationships page of Governance (DECISIONS 516, 519): every partner and funder on one line, with where it stands on the ladder (MoU, due diligence, work under way), the next step, and a warning where a step was taken out of order. Each rung opens the record behind it.
 * Who calls it: app/draw/page-body.ts. Depends on: the ladder rule (modules/36-governance/ladder.ts), the MoUs and files of Governance, the partners, assignments, funders and proposals in the View. Pure: a View and the screen state in, HTML out.
 * Data flow: one organisation's MoU, file and work -> ladderOf -> a line. The buttons are the ones the MoUs and Due diligence pages use, handled in governance-events.ts.
 *
 * Rules:
 * - Rule: "work under way" is counted from what OUTCOMES already holds: for a partner, the gifts assigned to it; for a funder, its proposals that are approved and not closed.
 * - Rule: a warning is said in words, with a count at the top, and is never colour alone.
 */

import { fileFor } from "../../modules/36-governance/files";
import { ladderOf, type Ladder } from "../../modules/36-governance/ladder";
import { mouOf } from "../../modules/36-governance/mous";
import { emptyGovernance, withMous, type DueFile, type Mou, type SubjectKind } from "../../modules/36-governance/types";
import { statusOf } from "../../modules/29-proposals/status";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";
import type { GovUi } from "./governance-state";
import { MOU_PILL } from "./mou-window";
import { notesHtml } from "./profile-page";

interface Line { kind: SubjectKind; refId: string; name: string; mou?: Mou; file?: DueFile; ladder: Ladder; workWords: string }
const FILE_PILL: Record<string, string> = { none: "", open: "blue", current: "ready", due: "unrouted", lapsed: "review", declined: "review" };

export function relationLines(v: View): Line[] {
  const g = withMous(v.governance ?? emptyGovernance()), today = v.today ?? "";
  const assigned = new Map<string, number>();
  for (const a of v.assignments?.records ?? []) assigned.set(a.partnerId, (assigned.get(a.partnerId) ?? 0) + 1);
  const line = (kind: SubjectKind, refId: string, name: string, work: number, workWords: string): Line => {
    const mou = mouOf(g.mous, kind, refId, name), file = fileFor(g.files, kind, refId);
    return { kind, refId, name, ...(mou ? { mou } : {}), ...(file ? { file } : {}), ladder: ladderOf(mou, file, work, today), workWords };
  };
  const partners = (v.projects ?? []).map((p) => { const n = assigned.get(p.id) ?? 0; return line("partner", p.id, p.name, n, n === 0 ? "" : `${n} gift${n === 1 ? "" : "s"} assigned`); });
  const funders = (v.proposals?.funders ?? []).map((f) => { const n = (v.proposals?.records ?? []).filter((p) => p.funderId === f.id && ["choosing-partners", "waiting-payment", "in-delivery"].includes(statusOf(p))).length; return line("funder", f.id, f.name, n, n === 0 ? "" : `${n} approved proposal${n === 1 ? "" : "s"}`); });
  // Most pressing first: those with a warning, then those furthest along.
  return [...partners, ...funders].sort((a, b) => b.ladder.warnings.length - a.ladder.warnings.length || b.ladder.rung - a.ladder.rung || a.name.localeCompare(b.name));
}

export function relationsPage(v: View, ui: GovUi): string {
  const lines = relationLines(v);
  const warned = lines.filter((l) => l.ladder.warnings.length > 0).length, complete = lines.filter((l) => l.ladder.rung >= 2 && l.ladder.warnings.length === 0).length;
  const tile = (n: number, label: string, warn = false): string => `<div class="gv-tile${warn && n > 0 ? " warn" : ""}"><b>${n}</b><span>${label}</span></div>`;
  const row = (l: Line): string => {
    const L = l.ladder;
    const mouBtn = l.mou ? `data-gov="win" data-kind="mou" data-id="${esc(l.mou.id)}"` : `data-gov="mou-new" data-kind="${l.kind}" data-ref="${esc(l.refId)}" data-name="${esc(l.name)}"`;
    const fileBtn = l.file ? `data-gov="win" data-kind="file" data-id="${esc(l.file.id)}"` : `data-gov="file-open" data-kind="${l.kind}" data-ref="${esc(l.refId)}" data-name="${esc(l.name)}"`;
    return `<tr${L.warnings.length ? ' class="attn"' : ""}><td class="clip" title="${esc(l.name)}"><b>${esc(l.name)}</b></td><td>${l.kind === "partner" ? "Partner" : "Funder"}</td>
      <td><button type="button" class="pill golink ${MOU_PILL[L.mou]}" ${mouBtn} title="${l.mou ? "Open the MoU" : "Start an MoU"}">${esc(L.mouWords)}</button></td>
      <td><button type="button" class="pill golink ${FILE_PILL[L.file]}" ${fileBtn} title="${l.file ? "Open the due diligence file" : "Open a due diligence file"}">${esc(L.fileWords)}</button></td>
      <td>${l.workWords ? `<button type="button" class="linkish" data-page="${l.kind === "partner" ? "partners" : "proposals"}">${esc(l.workWords)}</button>` : '<span class="muted">None yet</span>'}</td>
      <td class="gv-next">${L.warnings.length ? `<span class="gv-warn">${L.warnings.map(esc).join(" ")}</span> ` : ""}${L.next ? `<span class="muted">Next: ${esc(L.next)}.</span>` : L.warnings.length ? "" : '<span class="muted">In order.</span>'}</td></tr>`;
  };
  return `<h1>Relationships</h1>
    ${introHtml("Every partner and funder, and where each stands on the ladder: an MoU first, then due diligence under it, then work under a funding agreement. A warning shows where work is under way without the steps before it. It does not stop anything: you decide what to put right.")}
    ${notesHtml(ui)}
    <div class="gv-tiles">${tile(lines.length, "Organisations")}${tile(warned, "Out of order", true)}${tile(complete, "In order, ready for work")}${tile(lines.filter((l) => l.ladder.rung === 0).length, "Not started")}</div>
    <div class="card"><h2>The ladder <span class="muted">(${lines.length})</span></h2>
      ${lines.length === 0 ? '<div class="empty">No partner or funder yet. Add one on Partners or Proposals.</div>' : `<div class="tablewrap"><table class="gv-table gv-ladder gridlines"><thead><tr><th>Organisation</th><th>Kind</th><th>1. MoU</th><th>2. Due diligence</th><th>3. Work under way</th><th>What to do</th></tr></thead><tbody>${lines.map(row).join("")}</tbody></table></div>`}</div>`;
}

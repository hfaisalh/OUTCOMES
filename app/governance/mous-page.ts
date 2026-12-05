/**
 * mous-page.ts
 *
 * What it does: the MoUs page of Governance (DECISIONS 516, 517): every partner and funder with where its memorandum of understanding stands (none, in progress, in force, due, expired), and the MoUs made with other organisations. A line opens the MoU, or starts one.
 * Who calls it: app/draw/page-body.ts. Depends on: the MoU rules (modules/36-governance/mous.ts), the partners and funders in the View, and governance-state.ts. Pure: a View and the screen state in, HTML out.
 * Data flow: the saved MoUs -> one line for each organisation. The window is drawn by mou-window.ts; the buttons are handled in governance-events.ts.
 *
 * Rule: every partner and funder is listed, with or without an MoU, so a relationship with none is seen.
 */

import { isTheirs } from "../../modules/36-governance/mou-template";
import { mouOf, mouStanding, MOU_WORDS, STANDING_WORDS, type MouStanding } from "../../modules/36-governance/mous";
import { emptyGovernance, withMous, type Mou, type SubjectKind } from "../../modules/36-governance/types";
import { shortDate } from "../shared/dates";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";
import type { GovUi } from "./governance-state";
import { MOU_PILL } from "./mou-window";
import { notesHtml } from "./profile-page";

const KIND: Record<SubjectKind, string> = { partner: "Partner", funder: "Funder", other: "Other" };
interface Line { kind: SubjectKind; refId: string; name: string; mou?: Mou }

export function mouLines(v: View): Line[] {
  const g = withMous(v.governance ?? emptyGovernance());
  const line = (kind: SubjectKind, refId: string, name: string): Line => { const mou = mouOf(g.mous, kind, refId, name); return { kind, refId, name, ...(mou ? { mou } : {}) }; };
  const known = [...(v.projects ?? []).map((p) => line("partner", p.id, p.name)), ...(v.proposals?.funders ?? []).map((f) => line("funder", f.id, f.name))];
  const seen = new Set(known.flatMap((l) => (l.mou ? [l.mou.id] : [])));
  const names = new Set<string>();
  const others = g.mous.filter((m) => !seen.has(m.id) && m.refId === "").filter((m) => { const k = m.name.toLowerCase(); if (names.has(k)) return false; names.add(k); return true; }).map((m) => line(m.kind, "", m.name));
  return [...known, ...others];
}

export function mousPage(v: View, ui: GovUi): string {
  const today = v.today ?? "", lines = mouLines(v);
  const standing = (l: Line): MouStanding => mouStanding(l.mou, today);
  const count = (s: MouStanding): number => lines.filter((l) => standing(l) === s).length;
  const tile = (n: number, label: string, warn = false): string => `<div class="gv-tile${warn && n > 0 ? " warn" : ""}"><b>${n}</b><span>${label}</span></div>`;
  const row = (l: Line): string => {
    const s = standing(l), m = l.mou;
    const open = m ? `data-gov="win" data-kind="mou" data-id="${esc(m.id)}"` : `data-gov="mou-new" data-kind="${l.kind}" data-ref="${esc(l.refId)}" data-name="${esc(l.name)}"`;
    const terms = m ? (isTheirs(m.form.values["terms"]) ? "Theirs" : (m.form.values["terms"] ?? "").startsWith("Ours") ? "Ours" : "Mutual") : "";
    return `<tr class="rowlink" ${open} tabindex="0"><td class="clip" title="${esc(l.name)}"><b>${esc(l.name)}</b></td><td>${KIND[l.kind]}</td><td>${s === "none" ? '<span class="pill">No MoU</span>' : `<span class="pill ${MOU_PILL[s]}">${m && m.status !== "signed" && m.status !== "ended" ? MOU_WORDS[m.status] : STANDING_WORDS[s]}</span>`}</td><td>${m ? `${esc(m.ref)} <span class="muted">v${m.version}</span>` : ""}</td><td>${terms}</td><td>${m?.until && m.status === "signed" ? esc(shortDate(m.until)) : ""}</td><td class="acts"><button type="button" ${open}>${m ? "Open" : "Start an MoU"}</button></td></tr>`;
  };
  return `<h1>Memoranda of understanding</h1>
    ${introHtml("An MoU is the general terms you and another organisation work within: good faith, confidentiality, data sharing, safeguarding, conduct. It commits no money; each project has its own funding agreement. It is signed once a proposal is accepted in principle and before full due diligence is shared, and stands for three years. The wording here is a first draft from sector practice: have a solicitor confirm it before you send one.")}
    ${notesHtml(ui)}
    <div class="gv-tiles">${tile(count("current"), "In force")}${tile(count("progress"), "In progress")}${tile(count("due"), "Due for renewal", true)}${tile(count("expired"), "Expired", true)}${tile(count("none"), "No MoU")}</div>
    <div class="card"><div class="pf-head"><h2>Organisations <span class="muted">(${lines.length})</span></h2><form class="gv-add" data-gov-form="mou-new"><label class="sr-only" for="gv-mouname">Another organisation's name</label><input id="gv-mouname" name="name" placeholder="Another organisation" autocomplete="off"><button type="submit">Start an MoU</button></form></div>
      ${lines.length === 0 ? '<div class="empty">No partner or funder yet. Add one on Partners or Proposals, or start an MoU with another organisation above.</div>' : `<div class="tablewrap"><table class="gv-table gridlines"><thead><tr><th>Organisation</th><th>Kind</th><th>MoU</th><th>Ref</th><th>Terms</th><th>In force until</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${lines.map(row).join("")}</tbody></table></div>`}</div>`;
}

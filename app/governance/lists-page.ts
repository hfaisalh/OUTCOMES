/**
 * lists-page.ts
 *
 * What it does: the three list pages of Governance (DECISIONS 515): the due diligence library (every partner and funder with the standing of its file, and files on other organisations), the board mandates, and the calls for proposal. A line opens its window.
 * Who calls it: app/draw/page-body.ts. Depends on: the rules of modules/36-governance, the partners and funders in the View, and governance-ui.ts. Pure: a View and the screen state in, HTML out.
 * Data flow: the saved records -> one line each. The windows are drawn by governance-windows.ts; the buttons are handled in governance-events.ts.
 *
 * Rules:
 * - Rule: the library lists every partner and funder, with or without a file, so a relationship with no due diligence is seen, not hidden.
 * - Rule: a standing is said in words as well as colour.
 */

import { assess } from "../../modules/36-governance/assessment";
import { CALL_WORDS } from "../../modules/36-governance/calls";
import { DECISION_WORDS, FILE_WORDS, fileFor, fileStanding, type FileStanding } from "../../modules/36-governance/files";
import { contextRisk, MANDATE_WORDS, signaturesLeft } from "../../modules/36-governance/mandates";
import { emptyGovernance, type DueFile, type SubjectKind } from "../../modules/36-governance/types";
import { shortDate } from "../shared/dates";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";
import type { GovUi } from "./governance-state";
import { notesHtml } from "./profile-page";

const FILE_PILL: Record<FileStanding | "none", string> = { open: "blue", current: "ready", due: "unrouted", lapsed: "review", declined: "review", none: "" };
const KIND_WORDS: Record<SubjectKind, string> = { partner: "Partner", funder: "Funder", other: "Other" };
const money = (amount: string, currency: string): string => (amount === "" ? "" : `${esc(currency)} ${Number(amount).toLocaleString("en-GB")}`);

// --- The due diligence library ---
interface Line { kind: SubjectKind; refId: string; name: string; file?: DueFile }
export function libraryLines(v: View): Line[] {
  const g = v.governance ?? emptyGovernance();
  const partners = (v.projects ?? []).map((p): Line => { const file = fileFor(g.files, "partner", p.id); return { kind: "partner", refId: p.id, name: p.name, ...(file ? { file } : {}) }; });
  const funders = (v.proposals?.funders ?? []).map((f): Line => { const file = fileFor(g.files, "funder", f.id); return { kind: "funder", refId: f.id, name: f.name, ...(file ? { file } : {}) }; });
  const known = new Set([...partners, ...funders].flatMap((l) => (l.file ? [l.file.id] : [])));
  const others = g.files.filter((x) => !known.has(x.id)).map((file): Line => ({ kind: file.kind, refId: file.refId, name: file.name, file }));
  return [...partners, ...funders, ...others];
}

export function filesPage(v: View, ui: GovUi): string {
  const today = v.today ?? "", lines = libraryLines(v);
  const standing = (l: Line): FileStanding | "none" => (l.file ? fileStanding(l.file, today) : "none");
  const count = (s: FileStanding | "none"): number => lines.filter((l) => standing(l) === s).length;
  const tile = (n: number, label: string, warn = false): string => `<div class="gv-tile${warn && n > 0 ? " warn" : ""}"><b>${n}</b><span>${label}</span></div>`;
  const row = (l: Line): string => {
    const s = standing(l), a = l.file ? assess(l.file.answers) : null;
    const open = l.file ? `data-gov="win" data-kind="file" data-id="${esc(l.file.id)}"` : `data-gov="file-open" data-kind="${l.kind}" data-ref="${esc(l.refId)}" data-name="${esc(l.name)}"`;
    return `<tr class="rowlink" ${open} tabindex="0"><td class="clip" title="${esc(l.name)}"><b>${esc(l.name)}</b></td><td>${KIND_WORDS[l.kind]}</td><td>${s === "none" ? '<span class="pill">No file</span>' : `<span class="pill ${FILE_PILL[s]}">${FILE_WORDS[s]}</span>`}</td><td>${a && a.answered > 0 ? `${a.score}${a.tier ? ` <span class="muted">Tier ${a.tier}</span>` : ' <span class="muted">so far</span>'}` : ""}</td><td>${l.file?.decision ? esc(DECISION_WORDS[l.file.decision.result]) : ""}</td><td>${l.file?.decision && l.file.decision.result !== "declined" ? esc(shortDate(l.file.decision.until)) : ""}</td><td class="acts"><button type="button" ${open}>${l.file ? "Open" : "Open a file"}</button></td></tr>`;
  };
  return `<h1>Due diligence library</h1>
    ${introHtml("One file for each organisation you deal with: what you received from them, the screening and bank check, a scored assessment, and your decision with its conditions and the day it runs out. Every partner and funder is listed, with or without a file.")}
    ${notesHtml(ui)}
    <div class="gv-tiles">${tile(count("current"), "Current")}${tile(count("due"), "Due for renewal", true)}${tile(count("lapsed"), "Lapsed", true)}${tile(count("open"), "In review")}${tile(count("none"), "No file", true)}</div>
    <div class="card"><div class="pf-head"><h2>Organisations <span class="muted">(${lines.length})</span></h2><form class="gv-add" data-gov-form="file-new"><label class="sr-only" for="gv-newname">Another organisation's name</label><input id="gv-newname" name="name" placeholder="Another organisation" autocomplete="off"><button type="submit">Open a file</button></form></div>
      ${lines.length === 0 ? '<div class="empty">No partner or funder yet. Add one on Partners or Proposals, or open a file on another organisation above.</div>' : `<div class="tablewrap"><table class="gv-table gridlines"><thead><tr><th>Organisation</th><th>Kind</th><th>File</th><th>Assessment</th><th>Decision</th><th>Valid until</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${lines.map(row).join("")}</tbody></table></div>`}</div>`;
}

// --- Board mandates ---
export function mandatesPage(v: View, ui: GovUi): string {
  const g = v.governance ?? emptyGovernance();
  const row = (m: (typeof g.mandates)[number]): string => {
    const f = m.form.values, risk = contextRisk(m.form);
    const pill = m.status === "approved" ? "ready" : m.status === "declined" ? "review" : m.status === "signing" ? "unrouted" : "";
    return `<tr class="rowlink" data-gov="win" data-kind="mandate" data-id="${esc(m.id)}" tabindex="0"><td>${esc(m.ref)}</td><td class="clip" title="${esc(f["title"] ?? "")}"><b>${esc(f["title"] ?? "Untitled")}</b></td><td>${esc(f["country"] ?? "")}</td><td>${money(f["amount"] ?? "", f["currency"] ?? "")}</td><td>${risk.level ? `${risk.level} <span class="muted">${risk.average}</span>` : ""}</td><td><span class="pill ${pill}">${MANDATE_WORDS[m.status]}</span>${m.status === "signing" ? ` <span class="muted">${m.signatures.length} of ${m.needed}, ${signaturesLeft(m)} to go</span>` : ""}</td><td class="acts"><button type="button" data-gov="win" data-kind="mandate" data-id="${esc(m.id)}">Open</button></td></tr>`;
  };
  return `<h1>Board mandates</h1>
    ${introHtml("A mandate is the board's decision to spend an amount on named benefits in a country. It is written once, checked, and signed by as many signatories as the protocol asks for that amount. Only an approved mandate can have a call for proposal.")}
    ${notesHtml(ui)}
    <div class="card"><div class="pf-head"><h2>Mandates <span class="muted">(${g.mandates.length})</span></h2><button type="button" class="primary" data-gov="mandate-new">New mandate</button></div>
      ${g.mandates.length === 0 ? '<div class="empty">No mandate yet. Start one when the board decides to fund something.</div>' : `<div class="tablewrap"><table class="gv-table gridlines"><thead><tr><th>Ref</th><th>Title</th><th>Country</th><th>Amount</th><th>Context risk</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${[...g.mandates].reverse().map(row).join("")}</tbody></table></div>`}</div>`;
}

// --- Calls for proposal ---
export function callsPage(v: View, ui: GovUi): string {
  const g = v.governance ?? emptyGovernance();
  const ready = g.mandates.filter((m) => m.status === "approved");
  const row = (c: (typeof g.calls)[number]): string => {
    const f = c.form.values, m = g.mandates.find((x) => x.id === c.mandateId);
    const pill = c.status === "issued" ? "ready" : c.status === "closed" ? "" : "unrouted";
    return `<tr class="rowlink" data-gov="win" data-kind="call" data-id="${esc(c.id)}" tabindex="0"><td>${esc(c.ref)}</td><td class="clip" title="${esc(f["title"] ?? "")}"><b>${esc(f["title"] ?? "Untitled")}</b></td><td>${esc(m?.ref ?? "")}</td><td>${money(f["ceiling"] ?? "", f["currency"] ?? "")}</td><td>${esc(shortDate(f["deadline"] ?? ""))}</td><td><span class="pill ${pill}">${CALL_WORDS[c.status]}</span></td><td class="acts"><button type="button" data-gov="win" data-kind="call" data-id="${esc(c.id)}">Open</button></td></tr>`;
  };
  const make = ready.length === 0 ? `<span class="muted">Approve a mandate first.</span>` : `<form class="gv-add" data-gov-form="call-new"><label class="sr-only" for="gv-callman">Mandate</label><select id="gv-callman" name="mandateId">${ready.map((m) => `<option value="${esc(m.id)}">${esc(m.ref)} ${esc(m.form.values["title"] ?? "")}</option>`).join("")}</select><button type="submit" class="primary">Draft a call</button></form>`;
  return `<h1>Calls for proposal</h1>
    ${introHtml("A call is drafted from an approved mandate. What is already known is called in: the brief, the benefits, the ceiling, the shares, the dates and who to send to. You then write it for its reader, and AMAL Platform checks it never asks for more than the mandate allows. Issuing gives it a number and freezes it. Sending it to partners, and receiving proposals, is the next step to build.")}
    ${notesHtml(ui)}
    <div class="card"><div class="pf-head"><h2>Calls <span class="muted">(${g.calls.length})</span></h2>${make}</div>
      ${g.calls.length === 0 ? '<div class="empty">No call yet.</div>' : `<div class="tablewrap"><table class="gv-table gridlines"><thead><tr><th>Ref</th><th>Title</th><th>Mandate</th><th>Ceiling</th><th>Proposals in by</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${[...g.calls].reverse().map(row).join("")}</tbody></table></div>`}</div>`;
}

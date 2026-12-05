/**
 * governance-windows.ts
 *
 * What it does: the three windows of Governance (DECISIONS 515): a due diligence file (received, screening, assessment, decision), a board mandate (its sections and its signatures) and a call for proposal (its sections and a preview of the call as its reader will see it).
 * Who calls it: app/governance/governance-window-session.ts, which draws the open one outside the page. Depends on: the templates and rules of modules/36-governance, form-html.ts, assessment-html.ts and governance-ui.ts. Pure: a View and the screen state in, HTML out ("" when the record is gone).
 * Data flow: the saved record with any unsaved draft laid over it -> tabs of sections. The buttons are handled in governance-events.ts.
 *
 * Rules:
 * - Rule: every tab is drawn and the others only hidden, so one Save sends the whole form.
 * - Rule: a record that is frozen is drawn as text. What stops the next step is listed in words beside the button that would take it.
 * - Rule: the buttons offered are only the ones the record's status allows.
 */

import { CALL } from "../../modules/36-governance/calls-template";
import { callProblems, CALL_WORDS } from "../../modules/36-governance/calls";
import { assess } from "../../modules/36-governance/assessment";
import { DECISION_WORDS, FILE_WORDS, fileStanding } from "../../modules/36-governance/files";
import type { Section } from "../../modules/36-governance/forms";
import { contextRisk, mandateProblems, MANDATE_WORDS } from "../../modules/36-governance/mandates";
import { isSignatory, signatoriesOf } from "../../modules/36-governance/protocol";
import { DUE_FILE, MANDATE } from "../../modules/36-governance/templates";
import { emptyGovernance, withMous, type Governance } from "../../modules/36-governance/types";
import { shortDate, shortDateTime } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { REQ } from "../shared/required-mark";
import { windowTabs, winPanel, winTabOf, type WinTab } from "../shared/window-tabs";
import { assessmentHtml } from "./assessment-html";
import { sectionHtml } from "./form-html";
import { isDraft, shown, type GovUi } from "./governance-state";
import { mouWindow } from "./mou-window";

// --- The frame every Governance window shares ---
export function frame(v: View, o: { key: string; title: string; sub: string; tabs: WinTab[]; panels: Record<string, string>; footer: string; ui: GovUi }): string {
  const tab = winTabOf(v.winTabs?.["gov"], o.key, o.tabs);
  return `<div class="pf-overlay" role="dialog" aria-modal="true" aria-labelledby="gv-h" data-gov="close-overlay"><div class="pf-box gv-box" data-gov-form="${esc(o.key)}">
    <header role="none" class="gw-head"><div><h2 id="gv-h">${o.title}</h2><div class="gw-sub">${o.sub}</div></div><button type="button" data-gov="close" aria-label="Close">Close</button></header>
    ${windowTabs("gov", o.key, o.tabs, tab, "Parts of this record")}
    ${o.tabs.map((t) => `<div class="pf-body gv-body" ${winPanel("gov", t.id, tab)}>${o.panels[t.id] ?? ""}</div>`).join("")}
    <footer><span class="pf-error${o.ui.error ? "" : " ok"}" role="status">${esc(o.ui.error || o.ui.note)}</span>${isDraft(o.key) ? '<span class="pill unrouted">Not saved yet</span>' : ""}${o.footer}</footer></div></div>`;
}
export const sectionsOf = (t: readonly Section[], key: string, form: Parameters<typeof sectionHtml>[1], frozen: boolean): Record<string, string> => Object.fromEntries(t.map((s) => [s.id, sectionHtml(s, form, key, frozen)]));
export const tabsOf = (t: readonly Section[]): WinTab[] => t.map((s) => ({ id: s.id, label: s.title }));
export const problemsHtml = (list: string[], none: string): string => (list.length === 0 ? `<div class="note" role="status">${esc(none)}</div>` : `<div class="note warnnote" role="status"><b>${list.length} thing${list.length === 1 ? "" : "s"} to settle first:</b><ul>${list.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>`);
export const btn = (what: string, label: string, id: string, cls = "", more = ""): string => `<button type="button"${cls ? ` class="${cls}"` : ""} data-gov="${what}" data-id="${esc(id)}"${more}>${label}</button>`;

// --- A due diligence file ---
function fileWindow(v: View, g: Governance, id: string, ui: GovUi): string {
  const x = g.files.find((f) => f.id === id);
  if (!x) return "";
  const form = shown(x.id, x.form), a = assess(x.answers), s = fileStanding(x, v.today ?? "");
  const d = x.decision;
  const decided = d ? `<div class="note" role="status"><b>${DECISION_WORDS[d.result]}</b> by ${esc(d.by)} on ${esc(shortDate(d.at))}${d.result !== "declined" ? `, valid until ${esc(shortDate(d.until))}` : ""}. Any change to this file takes the decision away, so it is reviewed again.</div>` : `<p class="muted">No decision is recorded. A decision needs the whole assessment answered; approving also needs the screening result and the bank check.</p>`;
  const decide = `<div class="gv-decide">${btn("file-decide", "Approve", x.id, "primary", ' data-result="approved"')}${btn("file-decide", "Approve with conditions", x.id, "", ' data-result="conditional"')}${btn("file-decide", "Decline", x.id, "danger", ' data-result="declined"')}</div>`;
  return frame(v, {
    key: x.id, ui, title: esc(x.name), sub: `<span class="pill">${x.kind === "partner" ? "Partner" : x.kind === "funder" ? "Funder" : "Other organisation"}</span> <span class="pill ${s === "current" ? "ready" : s === "open" ? "blue" : "review"}">${FILE_WORDS[s]}</span> <span class="muted">Opened ${esc(shortDate(x.opened.at))} by ${esc(x.opened.by)}</span>`,
    tabs: [{ id: "received", label: "Received" }, { id: "screening", label: "Screening and bank" }, { id: "assessment", label: a.answered ? `Assessment (${a.score})` : "Assessment" }, { id: "decision", label: "Decision" }],
    panels: { ...sectionsOf(DUE_FILE.slice(0, 2), x.id, form, false), assessment: `<p class="muted gv-about">Answer about this organisation, from what you received and saw. Each answer is saved as you press it.</p>${assessmentHtml(x.answers, x.id)}`, decision: `${decided}${sectionHtml(DUE_FILE[2] as Section, form, x.id)}${decide}<p class="muted">Save the conditions before recording a decision.</p>` },
    footer: btn("file-save", "Save", x.id, "primary"),
  });
}

// --- A board mandate ---
function mandateWindow(v: View, g: Governance, id: string, ui: GovUi, me: string): string {
  const m = g.mandates.find((x) => x.id === id);
  if (!m) return "";
  const draft = m.status === "draft", form = draft ? shown(m.id, m.form) : m.form;
  const risk = contextRisk(form), hasCall = g.calls.some((c) => c.mandateId === m.id), mine = isSignatory(g.protocol, me), signed = m.signatures.some((s) => s.name.trim().toLowerCase() === me.trim().toLowerCase());
  const pill = m.status === "approved" ? "ready" : m.status === "declined" ? "review" : m.status === "signing" ? "unrouted" : "";
  const signing = draft ? problemsHtml(mandateProblems(m.form, g.protocol), "Nothing is missing. It can be sent for signature.") + (isDraft(m.id) ? '<p class="muted">Save first: this list reads what is saved.</p>' : "")
    : `<div class="gv-signs"><p><b>${m.signatures.length} of ${m.needed}</b> signature${m.needed === 1 ? "" : "s"}${m.sent ? `, sent by ${esc(m.sent.by)} on ${esc(shortDate(m.sent.at))}` : ""}.</p>
        <ul>${m.signatures.map((s) => `<li><span class="pill ready">Signed</span> <b>${esc(s.name)}</b> <span class="muted">${esc(shortDateTime(s.at))}</span></li>`).join("")}${signatoriesOf(g.protocol).filter((p) => !m.signatures.some((s) => s.name.trim().toLowerCase() === p.name.trim().toLowerCase())).map((p) => `<li><span class="pill">${m.status === "signing" ? "Waiting" : "Did not sign"}</span> ${esc(p.name)} <span class="muted">${esc(p.title)}</span></li>`).join("")}</ul>
        ${m.declined ? `<div class="note warnnote"><b>Declined</b> by ${esc(m.declined.by)} on ${esc(shortDate(m.declined.at))}: ${esc(m.declined.why)}</div>` : ""}
        ${m.status === "signing" && !mine ? `<p class="muted">Only a signatory named in the protocol can sign. You are signed in as ${esc(me)}.</p>` : ""}
        ${m.status === "signing" && ui.askDecline ? `<form class="gv-decline" data-gov-form="decline" data-id="${esc(m.id)}"><label for="gv-why">Why it is declined ${REQ}</label><textarea id="gv-why" name="why" rows="2" required></textarea><span class="actions"><button type="submit" class="danger">Decline the mandate</button><button type="button" data-gov="decline-cancel">Cancel</button></span></form>` : ""}</div>`;
  const footer = draft ? `${btn("mandate-remove", "Remove", m.id, "danger")}${btn("mandate-save", "Save", m.id)}${btn("mandate-send", "Send for signature", m.id, "primary")}`
    : m.status === "signing" ? `${btn("mandate-reopen", "Take back to draft", m.id)}${mine && !signed ? `${btn("decline-ask", "Decline", m.id)}${btn("mandate-sign", "Sign", m.id, "primary")}` : ""}`
    : `${hasCall ? "" : btn("mandate-reopen", "Take back to draft", m.id)}${m.status === "approved" ? btn("call-new", hasCall ? "Draft another call" : "Draft a call for proposal", m.id, "primary") : ""}`;
  return frame(v, {
    key: m.id, ui, title: `${esc(m.ref)} ${esc(form.values["title"] ?? "New mandate")}`, sub: `<span class="pill ${pill}">${MANDATE_WORDS[m.status]}</span>${risk.level ? ` <span class="muted">Context risk ${risk.level.toLowerCase()} (${risk.average} of 5)</span>` : ""}`,
    tabs: [...tabsOf(MANDATE), { id: "signing", label: draft ? "Ready to send?" : "Signatures", ...(draft ? {} : { count: m.signatures.length }) }],
    panels: { ...sectionsOf(MANDATE, m.id, form, !draft), signing }, footer,
  });
}

// --- A call for proposal ---
export function callDocument(g: Governance, callId: string): string {
  const c = g.calls.find((x) => x.id === callId);
  if (!c) return "";
  const p = g.profile.form.values, m = g.mandates.find((x) => x.id === c.mandateId), form = c.status === "draft" ? shown(c.id, c.form) : c.form;
  return `<article class="gv-doc"><div class="gv-doc-head"><p class="gv-doc-kind">Call for proposal</p><h3>${esc(form.values["title"] ?? "Untitled")}</h3>
    <p class="muted">${esc(c.ref)}${c.issued ? `, issued ${esc(shortDate(c.issued.at))}` : ", draft"}${m ? `, under mandate ${esc(m.ref)}` : ""}</p>
    <p><b>From:</b> ${esc(p["legalName"] ?? "Your organisation (fill in your profile)")}${p["regNumber"] ? `, ${esc(p["legalStatus"] ?? "registered")} ${esc(p["regNumber"])}` : ""}${p["address"] ? `<br><span class="muted">${esc(p["address"])}</span>` : ""}</p></div>
    ${CALL.map((s, n) => `<section><h4>${n + 1}. ${esc(s.title)}</h4>${sectionHtml({ ...s, about: "" }, form, `doc-${c.id}`, true)}</section>`).join("")}</article>`;
}
function callWindow(v: View, g: Governance, id: string, ui: GovUi): string {
  const c = g.calls.find((x) => x.id === id);
  if (!c) return "";
  const draft = c.status === "draft", form = draft ? shown(c.id, c.form) : c.form, m = g.mandates.find((x) => x.id === c.mandateId);
  const check = draft ? problemsHtml(callProblems(c.form, m), "Nothing is missing. It can be issued.") + (isDraft(c.id) ? '<p class="muted">Save first: this list and the preview read what is saved.</p>' : "") : "";
  const footer = draft ? `${btn("call-remove", "Remove", c.id, "danger")}${btn("call-save", "Save", c.id)}${btn("call-issue", "Issue the call", c.id, "primary")}` : c.status === "issued" ? btn("call-close", "Close the call", c.id) : "";
  return frame(v, {
    key: c.id, ui, title: `${esc(c.ref)} ${esc(form.values["title"] ?? "")}`, sub: `<span class="pill ${c.status === "issued" ? "ready" : draft ? "unrouted" : ""}">${CALL_WORDS[c.status]}</span>${m ? ` <span class="muted">From ${esc(m.ref)}, ceiling ${esc(m.form.values["currency"] ?? "")} ${Number(m.form.values["amount"] ?? 0).toLocaleString("en-GB")}</span>` : ""}`,
    tabs: [...tabsOf(CALL), { id: "preview", label: "Preview" }], panels: { ...sectionsOf(CALL, c.id, form, !draft), preview: `${check}${callDocument(g, c.id)}` }, footer,
  });
}

// The open window, or "" when nothing is open or the record is gone.
export function governanceWindowHtml(v: View, ui: GovUi, me: string): string {
  const g = withMous(v.governance ?? emptyGovernance());
  if (ui.win.kind === "mou") return mouWindow(v, g, ui.win.id, ui, me);
  return ui.win.kind === "file" ? fileWindow(v, g, ui.win.id, ui) : ui.win.kind === "mandate" ? mandateWindow(v, g, ui.win.id, ui, me) : ui.win.kind === "call" ? callWindow(v, g, ui.win.id, ui) : "";
}

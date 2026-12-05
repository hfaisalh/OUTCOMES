/**
 * mou-window.ts
 *
 * What it does: the window of one memorandum of understanding (DECISIONS 516, 517): its parties and term, its clauses, its signatures, and the MoU drawn as a document from what is written in the form.
 * Who calls it: app/governance/governance-windows.ts (the open window). Depends on: the MoU template and rules (modules/36-governance), form-html.ts and the frame of governance-windows.ts. Pure: a View and the screen state in, HTML out ("" when the MoU is gone).
 * Data flow: the saved MoU with any unsaved draft laid over it -> tabs. The buttons are handled in governance-events.ts.
 *
 * Rules:
 * - Rule: the document is drawn from the form, never typed apart from it. While the MoU is a draft it follows every saved change; once sent for signature the form is frozen, so the document is exactly what was signed.
 * - Rule: a binding clause says so in the document. On the other side's terms, the document says so and gives their reference and main points in place of our clauses.
 * - Rule: the buttons offered are only the ones the MoU's status allows.
 */

import type { FormData } from "../../modules/36-governance/forms";
import { CLAUSES, isTheirs, MOU } from "../../modules/36-governance/mou-template";
import { MOU_WORDS, mouProblems, mouStanding, STANDING_WORDS } from "../../modules/36-governance/mous";
import { isSignatory, signatoriesOf } from "../../modules/36-governance/protocol";
import type { Governance, Mou } from "../../modules/36-governance/types";
import { shortDate, shortDateTime } from "../shared/dates";
import { esc, type View } from "../shared/pages";
import { REQ } from "../shared/required-mark";
import { isDraft, shown, type GovUi } from "./governance-state";
import { btn, frame, problemsHtml, sectionsOf, tabsOf } from "./governance-windows";

export const MOU_PILL: Record<string, string> = { none: "", progress: "unrouted", current: "ready", due: "unrouted", expired: "review", ended: "" };

// --- The MoU as a document, drawn from the form ---
export function mouDocument(g: Governance, m: Mou, form: FormData): string {
  const v = form.values, p = g.profile.form.values;
  const us = p["legalName"] ?? "Your organisation (fill in your profile)", them = v["theirName"] ?? m.name;
  const party = (name: string, reg: string, address: string): string => `<p><b>${esc(name)}</b>${reg ? `<br>${esc(reg)}` : ""}${address ? `<br><span class="muted">${esc(address)}</span>` : ""}</p>`;
  const body = isTheirs(v["terms"])
    ? `<section><h4>Terms</h4><p>This memorandum is signed on the terms of ${esc(them)}${v["theirRef"] ? `, in its document ${esc(v["theirRef"])}` : ""}. Its main points, as recorded by ${esc(us)}:</p><p class="gv-read">${esc(v["theirSummary"] ?? "")}</p></section>`
    : CLAUSES.map((c, n) => `<section><h4>${n + 1}. ${esc(c.title)}${c.binding ? ' <span class="pill">binding</span>' : ""}</h4><p class="gv-read">${esc(v[`cl.${c.id}`] ?? "")}</p></section>`).join("");
  const ours = m.signatures.length ? m.signatures.map((s) => `<li>${esc(s.name)}, ${esc(shortDate(s.at))}</li>`).join("") : "<li class=\"muted\">Not signed yet</li>";
  const theirs = m.theirs ? `<li>${esc(m.theirs.names)}, ${esc(shortDate(m.theirs.on))}</li>` : "<li class=\"muted\">Not signed yet</li>";
  return `<article class="gv-doc"><div class="gv-doc-head"><p class="gv-doc-kind">Memorandum of understanding</p><h3>${esc(us)} and ${esc(them)}</h3>
      <p class="muted">${esc(m.ref)}, version ${m.version}${m.inForce ? `, in force from ${esc(shortDate(m.inForce))} to ${esc(shortDate(m.until ?? ""))}` : `, ${MOU_WORDS[m.status].toLowerCase()}`}. Stands for ${esc(v["years"] ?? "3")} years. Governing law: ${esc(v["law"] ?? "")}.</p></div>
    <section><h4>Between</h4><div class="gv-parties">${party(us, [p["legalStatus"], p["regNumber"]].filter(Boolean).join(" "), p["address"] ?? "")}${party(them, v["theirReg"] ?? "", v["theirAddress"] ?? "")}</div>${v["scope"] ? `<p><b>What the parties expect to work on:</b> ${esc(v["scope"])}</p>` : ""}</section>
    ${body}
    <section><h4>Signed</h4><div class="gv-parties"><div><b>For ${esc(us)}</b><ul>${ours}</ul></div><div><b>For ${esc(them)}</b><ul>${theirs}</ul></div></div></section></article>`;
}

export function mouWindow(v: View, g: Governance, id: string, ui: GovUi, me: string): string {
  const m = g.mous.find((x) => x.id === id);
  if (!m) return "";
  const draft = m.status === "draft", form = draft ? shown(m.id, m.form) : m.form;
  const standing = mouStanding(m, v.today ?? ""), mine = isSignatory(g.protocol, me), signed = m.signatures.some((s) => s.name.trim().toLowerCase() === me.trim().toLowerCase());
  const waitingOurs = signatoriesOf(g.protocol).filter((p) => !m.signatures.some((s) => s.name.trim().toLowerCase() === p.name.trim().toLowerCase()));
  const signing = draft ? problemsHtml(mouProblems(m.form, g.protocol), "Nothing is missing. It can be sent for signature.") + (isDraft(m.id) ? '<p class="muted">Save first: this list and the document read what is saved.</p>' : "")
    : `<div class="gv-signs"><p><b>Our side: ${m.signatures.length} of ${m.needed}</b> signature${m.needed === 1 ? "" : "s"}${m.sent ? `, sent by ${esc(m.sent.by)} on ${esc(shortDate(m.sent.at))}` : ""}.</p>
        <ul>${m.signatures.map((s) => `<li><span class="pill ready">Signed</span> <b>${esc(s.name)}</b> <span class="muted">${esc(shortDateTime(s.at))}</span></li>`).join("")}${m.status === "signing" ? waitingOurs.map((p) => `<li><span class="pill">Waiting</span> ${esc(p.name)} <span class="muted">${esc(p.title)}</span></li>`).join("") : ""}</ul>
        <p><b>Their side:</b> ${m.theirs ? `signed by ${esc(m.theirs.names)} on ${esc(shortDate(m.theirs.on))} <span class="muted">(recorded by ${esc(m.theirs.recordedBy)})</span>` : m.status === "countersign" ? "waiting. Send them the document (the Document tab can be printed or saved as a PDF), then record their signature here." : "not yet."}</p>
        ${m.status === "countersign" ? `<form class="gv-decline" data-gov-form="countersign" data-id="${esc(m.id)}"><label for="gv-cs-names">Who signed for them (names and positions) ${REQ}</label><input id="gv-cs-names" name="names" required autocomplete="off"><label for="gv-cs-on">The day they signed ${REQ}</label><input id="gv-cs-on" name="on" type="date" required max="${esc(v.today ?? "")}"><span class="actions"><button type="submit" class="primary">Record their signature</button></span></form>` : ""}
        ${m.status === "signing" && !mine ? `<p class="muted">Only a signatory named in the protocol can sign. You are signed in as ${esc(me)}.</p>` : ""}
        ${m.ended ? `<div class="note warnnote"><b>Ended</b> by ${esc(m.ended.by)} on ${esc(shortDate(m.ended.at))}: ${esc(m.ended.why)}</div>` : ""}
        ${m.status === "signed" && ui.askDecline ? `<form class="gv-decline" data-gov-form="mou-end" data-id="${esc(m.id)}"><label for="gv-why">Why it is ended ${REQ}</label><textarea id="gv-why" name="why" rows="2" required></textarea><span class="actions"><button type="submit" class="danger">End the MoU</button><button type="button" data-gov="decline-cancel">Cancel</button></span></form>` : ""}</div>`;
  const doc = `<div class="gv-noprint">${draft ? '<p class="muted gv-about">Drawn from the form. It follows every saved change until the MoU is sent for signature.</p>' : '<p class="muted gv-about">This is the wording as it was sent for signature. It cannot change; a change is a new version.</p>'}<div class="actions"><button type="button" data-gov="print">Print or save as PDF</button></div></div>${mouDocument(g, m, form)}`;
  const footer = draft ? `${btn("mou-remove", "Remove", m.id, "danger")}${btn("mou-save", "Save", m.id)}${btn("mou-send", "Send for signature", m.id, "primary")}`
    : m.status === "signing" ? `${btn("mou-reopen", "Take back to draft", m.id)}${mine && !signed ? btn("mou-sign", "Sign", m.id, "primary") : ""}`
    : m.status === "countersign" ? btn("mou-reopen", "Take back to draft", m.id)
    : m.status === "signed" ? `${btn("decline-ask", "End the MoU", m.id)}${btn("mou-renew", "Start a new version", m.id, "primary")}` : "";
  return frame(v, {
    key: m.id, ui, title: `${esc(m.ref)} ${esc(m.name)}`, sub: `<span class="pill ${MOU_PILL[standing]}">${m.status === "signed" ? STANDING_WORDS[standing] : MOU_WORDS[m.status]}</span> <span class="muted">Version ${m.version}${m.until ? `, until ${esc(shortDate(m.until))}` : ""}. The wording is a draft for a solicitor to confirm before it is sent to another organisation.</span>`,
    tabs: [...tabsOf(MOU), { id: "signing", label: draft ? "Ready to send?" : "Signatures" }, { id: "document", label: "Document" }],
    panels: { ...sectionsOf(MOU, m.id, form, !draft), signing, document: doc }, footer,
  });
}

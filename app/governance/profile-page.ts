/**
 * profile-page.ts
 *
 * What it does: the Profile and Protocol pages of Governance (DECISIONS 515). Profile: the organisation's standing profile in sections, its own assessment, and a summary of where it stands (current or not, what is missing, what is running out). Protocol: who may sign, and the signatures needed by amount.
 * Who calls it: app/draw/page-body.ts. Depends on: the templates and rules of modules/36-governance, form-html.ts, assessment-html.ts, the window tabs and governance-ui.ts. Pure: a View and the screen state in, HTML out.
 * Data flow: the saved profile with any unsaved draft laid over it -> the form. The buttons are handled in governance-events.ts.
 *
 * Rules:
 * - Rule: every section is drawn and the others only hidden, so one Save sends the whole profile and nothing typed in another section is lost.
 * - Rule: the summary says in words what stops the profile from being confirmed.
 */

import type { Tier } from "../../modules/36-governance/forms";
import { PACK_STATEMENT, PACK_WORDS, packFill, packTemplate, profileSummary, STANDING_WORDS, type ProfileSummary } from "../../modules/36-governance/profile";
import { bandsOf, signatoriesOf } from "../../modules/36-governance/protocol";
import { isEmptyGovernance, isSampleGovernance } from "../../modules/36-governance/sample";
import { PROFILE, PROTOCOL } from "../../modules/36-governance/templates";
import { emptyGovernance } from "../../modules/36-governance/types";
import { shortDate } from "../shared/dates";
import { introHtml } from "../shared/intro";
import { esc, type View } from "../shared/pages";
import { windowTabs, winPanel, winTabOf } from "../shared/window-tabs";
import { assessmentHtml } from "./assessment-html";
import { sectionHtml, withTiers, withUploads } from "./form-html";
import { isDraft, shown, type GovUi } from "./governance-state";

export const notesHtml = (ui: GovUi): string => `${ui.error ? `<div class="note warnnote" role="alert"><b>Not done:</b> ${esc(ui.error)}</div>` : ""}${ui.note ? `<div class="note" role="status">${esc(ui.note)}</div>` : ""}`;
const PILL: Record<string, string> = { empty: "", draft: "unrouted", current: "ready", due: "unrouted", lapsed: "review" };

function summaryHtml(s: ProfileSummary): string {
  const tile = (value: string, label: string, sub = ""): string => `<div class="gv-tile"><b>${value}</b><span>${label}</span>${sub ? `<small class="muted">${sub}</small>` : ""}</div>`;
  const a = s.assessed;
  return `<div class="gv-tiles">
    ${tile(`<span class="pill ${PILL[s.standing]}">${STANDING_WORDS[s.standing]}</span>`, "Standing", s.until ? `until ${esc(shortDate(s.until))}` : "")}
    ${tile(`${s.filled}%`, "Filled", s.missing.length ? `${s.missing.length} needed field${s.missing.length === 1 ? "" : "s"} left` : "nothing needed is missing")}
    ${tile(`${s.held.documents} of ${s.held.ofDocuments}`, "Documents held")}${tile(`${s.held.policies} of ${s.held.ofPolicies}`, "Policies held")}
    ${tile(a.answered === 0 ? "–" : String(a.score), "Assessment", a.tier ? `Tier ${a.tier}` : a.answered ? `${a.answered} of ${a.total} answered` : "not started")}</div>
    ${s.expiries.length ? `<div class="note warnnote" role="status"><b>Running out:</b> ${s.expiries.map((e) => `${esc(e.label)} (${e.lapsed ? "ran out" : "until"} ${esc(shortDate(e.until))})`).join("; ")}.</div>` : ""}
    ${s.concerns.length ? `<div class="note warnnote" role="status"><b>${s.concerns.length} declaration${s.concerns.length === 1 ? " needs" : "s need"} a second look.</b> Give the details under Declarations.</div>` : ""}`;
}

export function profilePage(v: View, ui: GovUi, sandbox = false): string {
  const g = v.governance ?? emptyGovernance();
  // Rule (DECISIONS 515): in a sandbox, an untouched Governance offers an invented set to try, and the sample can be taken away again.
  const sample = !sandbox ? "" : isEmptyGovernance(g) ? `<div class="note" role="status">Nothing is filled in yet. <button type="button" class="primary" data-gov="sample-load">Load sample records to try</button> <span class="muted">A profile, a protocol with you as a signatory, two mandates, a draft call and two due diligence files, all invented.</span></div>` : isSampleGovernance(g) ? `<div class="note" role="status">These are sample records. <button type="button" data-gov="sample-clear">Remove the sample</button></div>` : "";
  const form = shown("profile", g.profile.form);
  const s = profileSummary(g.profile, v.today ?? "");
  // Rule (DECISIONS 521): a document is uploaded here and filed by OUTCOMES in the document store. Until the store is set up the button is off, and says where to set it up.
  const ds = v.docStore, storeOn = ds?.settings.enabled === true && ds.host.secretFound;
  const store = v.live ? { ready: storeOn, why: storeOn ? "" : "The document store is not set up yet. An administrator sets it up under Data, Document store." } : null;
  // Rule (DECISIONS 528): once the document store is on, files are uploaded, so the Documents section says so and no longer asks for the address that typed links had to start with.
  const sections = !storeOn ? PROFILE : PROFILE.map((x) => x.id !== "documents" ? x : { ...x, about: "Say what is held and give its date. A document that runs out says until when. Upload each document with its button: AMAL Platform files it in your document store and keeps its versions. A file is never in the public pack.", fields: x.fields.filter((f) => f.id !== "docStore") });
  const tabs = [...PROFILE.map((x) => ({ id: x.id, label: x.title })), { id: "assessment", label: "Assessment" }, { id: "packs", label: "Packs to send" }];
  // Rule (DECISIONS 516): the two packs are drawn from what is saved, read only: the public one for a proposal, the full one for after an MoU.
  const pack = (tier: Tier): string => { const w = PACK_WORDS[tier], n = packFill(g.profile, tier); return `<details class="gv-pack"${tier === 1 ? " open" : ""}><summary><b>${w.name}</b> <span class="pill ${tier === 1 ? "ready" : "unrouted"}">${tier === 1 ? "Tier 1: public" : "Tier 2: after an MoU"}</span> <span class="muted">${n.filled} of ${n.of} fields filled</span></summary>
    <p class="muted gv-about">${esc(w.when)}</p><article class="gv-doc"><div class="gv-doc-head"><p class="gv-doc-kind">${w.name}</p><h3>${esc(g.profile.form.values["legalName"] ?? "Your organisation")}</h3><p class="muted">${s.standing === "current" || s.standing === "due" ? `Confirmed as current on ${esc(shortDate(g.profile.confirmed?.at ?? ""))}, valid until ${esc(shortDate(s.until))}` : "Not confirmed as current"}</p><p>${esc(PACK_STATEMENT)}</p></div>
    ${packTemplate(tier).map((x, i) => `<section><h4>${i + 1}. ${esc(x.title)}</h4>${sectionHtml({ ...x, about: "" }, g.profile.form, `pack${tier}`, true)}</section>`).join("")}</article></details>`; };
  const tab = winTabOf(v.winTabs?.["govp"], "profile", tabs);
  const confirm = s.standing === "current" || s.standing === "due" ? `<span class="muted">Confirmed by ${esc(g.profile.confirmed?.by ?? "")} on ${esc(shortDate(g.profile.confirmed?.at ?? ""))}.</span>` : `<button type="button" data-gov="profile-confirm"${s.missing.length || isDraft("profile") ? " disabled" : ""} title="${s.missing.length ? `Still needed: ${esc(s.missing.slice(0, 5).join("; "))}` : isDraft("profile") ? "Save first" : "Says the profile is right today. It stays current for 12 months."}">Confirm as current</button>`;
  return `<h1>Your standing profile</h1>
    ${introHtml("Who your organisation is, who governs it, who to write to, and what it holds: filled in once and kept current, so it can be sent wherever it is asked for instead of being typed again. No bank account number and no identity document is kept here. A field marked after MoU is never in the public pack.")}
    ${notesHtml(ui)}${sample}${summaryHtml(s)}${store && !store.ready ? `<div class="note" role="status">Uploading documents needs the document store. ${esc(store.why)} Until then, a link to where a document is kept can be typed on its line.</div>` : ""}
    <div class="card gv-card" data-gov-form="profile">
      <div class="gv-actions"><button type="button" class="primary" data-gov="profile-save">Save</button>${confirm}${isDraft("profile") ? '<span class="pill unrouted">Not saved yet</span>' : ""}</div>
      ${windowTabs("govp", "profile", tabs, tab, "Sections of the profile", "pf-tabs win-tabs dash-tabstrip")}
      ${withUploads(store, () => withTiers(true, () => sections.map((x) => `<div class="gv-panel" ${winPanel("govp", x.id, tab)}>${sectionHtml(x, form, "profile")}</div>`).join("")))}
      <input type="file" id="gv-upload" class="sr-only" tabindex="-1" aria-label="Choose the file to upload" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.csv,.txt,.odt,.ods">
      <div class="gv-panel" ${winPanel("govp", "assessment", tab)}><p class="muted gv-about">Answer about your own organisation, honestly: the plan it gives is for you. Each answer is saved as you press it.</p>${assessmentHtml(g.profile.answers, "")}</div>
      <div class="gv-panel" ${winPanel("govp", "packs", tab)}><p class="muted gv-about">What leaves your organisation, and when. Both are drawn from what is saved above. No identity document is in either: one is given only when asked for, with a reason, after an MoU.</p>${pack(1)}${pack(2)}</div>
    </div>`;
}

export function protocolPage(v: View, ui: GovUi): string {
  const g = v.governance ?? emptyGovernance();
  const form = shown("protocol", g.protocol);
  const people = signatoriesOf(g.protocol), bands = bandsOf(g.protocol), cur = g.protocol.values["currency"] ?? "";
  const reads = people.length === 0 || bands.length === 0 ? `<p class="muted">Nothing is set yet. Until it is, no mandate can be sent for signature.</p>` : `<ul class="gv-reads">${bands.map((b, i) => `<li>${b.upTo === null ? `Above ${esc(cur)} ${(bands[i - 1]?.upTo ?? 0).toLocaleString("en-GB")}` : `Up to ${esc(cur)} ${b.upTo.toLocaleString("en-GB")}`}: <b>${b.signatures} signature${b.signatures === 1 ? "" : "s"}</b>${b.note ? ` <span class="muted">(${esc(b.note)})</span>` : ""}</li>`).join("")}</ul><p class="muted">${people.length} ${people.length === 1 ? "person may" : "people may"} sign: ${people.map((p) => esc(p.name)).join(", ")}.</p>`;
  return `<h1>Governance protocol</h1>
    ${introHtml("Who may sign a decision, and how many signatures it needs by its amount. A board mandate is released only when it carries them. A signatory signs under their own sign-in, so the name here must be the same as on their AMAL Platform account.")}
    ${notesHtml(ui)}
    <div class="gv-two"><div class="card gv-card" data-gov-form="protocol"><div class="gv-actions"><button type="button" class="primary" data-gov="protocol-save">Save</button>${isDraft("protocol") ? '<span class="pill unrouted">Not saved yet</span>' : ""}</div>${PROTOCOL.map((x) => sectionHtml(x, form, "protocol")).join("")}</div>
    <div class="card gv-card"><h2>As it reads now</h2>${reads}</div></div>`;
}

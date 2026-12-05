/**
 * organisation-page.ts
 *
 * What it does: draws the Organisation page as tabs, one section at a time (DECISIONS 522), in the order a person needs them (DECISIONS 456): the organisation's own profile (profile-card.ts, DECISIONS 452), the feature switches as tiles, sample data (sandbox only), and at the bottom, folded away, how gifts are recognised. The older sign-in accounts card shows only where the Users page is switched off.
 * Who calls it: app/draw/page-body.ts and the tests. Depends on: the files it imports. Pure: it takes a View and returns HTML.
 */

import { hasSample } from "../../modules/07-beneficiaries/sample-setup";
import { FEATURES, featureOn } from "../../modules/20-platform/features";
import { accountsCard } from "../accounts-card";
import { esc } from "../shared/pages";
import type { View } from "../shared/pages";
import { switchHtml } from "../shared/switch";
import { windowTabs, winPanel, winTabOf } from "../shared/window-tabs";
import { profileCard } from "./profile-card";
import { docStoreCard } from "./doc-store-card";
import { repsCard } from "./reps-card";
import { backupsCard } from "./backups-card";
import { backupsUi } from "../session/backups";

// Rule (DECISIONS 426, 522): a page with many sections is shown one section at a time, as tabs, so nothing is found by scrolling. Every tab is drawn and the others only hidden, so what is typed in one survives a look at another. A section with nothing to show for this organisation has no tab.
export function settingsPage(v: View): string {
  const parts = [
    { id: "profile", label: "Profile", html: profileCard(v) },
    { id: "features", label: "Features", html: featuresCard(v) },
    { id: "store", label: "Document store", html: docStoreCard(v) },
    { id: "reps", label: "Reps", html: repsCard(v) },
    { id: "backups", label: "Backups", html: v.live ? backupsCard(backupsUi()) : "" },
    { id: "accounts", label: "Sign-in accounts", html: featureOn(v.features, "users") ? "" : accountsCard(v) },
    { id: "sample", label: "Sample data", html: `${sampleCard(v)}${scenarioCard(v)}` },
    { id: "technical", label: "Technical", html: connectorCard(v) },
  ].filter((p) => p.html.trim() !== "");
  const current = winTabOf(v.winTabs?.["orgp"], "organisation", parts);
  return `
    <h1>Organisation</h1><p class="sub">Who this organisation is and which features it uses. The people who sign in are on Users.</p>
    <div class="obx-tabs">${windowTabs("orgp", "organisation", parts.map(({ id, label }) => ({ id, label })), current, "Sections of Organisation", "pf-tabs win-tabs dash-tabstrip")}${parts.map((p) => `<div ${winPanel("orgp", p.id, current)}>${p.html}</div>`).join("")}</div>`;
}

// How gifts are recognised in the feed: read-only and technical, so it is folded away at the bottom (DECISIONS 456).
function connectorCard(v: View): string {
  return `<details class="card org-tech" open><summary><h2>How gifts are recognised</h2><span class="muted">Technical, read only</span></summary><table><tbody>
      <tr><td>Column that says an item needs feedback</td><td><code>${esc(v.config.triggerColumn)}</code></td></tr>
      <tr><td>Values that mean yes</td><td>${v.config.yesValues.map((x) => `<code>${esc(x)}</code>`).join(" ")}</td></tr>
      <tr><td>Values that mean paid</td><td>${v.config.paidValues.map((x) => `<code>${esc(x)}</code>`).join(" ")}</td></tr>
      <tr><td>How the feed is read</td><td>Database view or API (chosen per organisation)</td></tr></tbody></table>
    <p class="muted">${v.live ? "These settings are read-only here. Gifts come from the CRM exports or the feed you loaded." : "In this demo the settings are read-only and the feed is the invented sample."}</p></details>`;
}

// The feature switches card (DECISIONS 332): which features are on for this organisation. There is one version of OUTCOMES for every organisation, so a new feature is built off and switched on here, for the test organisation first. Only on a live organisation, since the choice is saved.
function featuresCard(v: View): string {
  if (!v.live) return "";
  const rows = FEATURES.map((f) => `<div class="ft-tile${featureOn(v.features, f.id) ? " on" : ""}">${switchHtml({ label: f.label, on: featureOn(v.features, f.id), attrs: `data-feature="${esc(f.id)}"` })}<p class="muted">${esc(f.what)}</p></div>`).join("");
  return `<div class="card"><h2>Features</h2>
    <p class="muted">Switch on the parts of OUTCOMES this organisation uses. Switching a feature off hides it and changes none of your data. Every organisation runs the same version, so a new feature arrives switched off and is tried in a sandbox first.</p><div class="ft-grid">${rows}</div></div>`;
}

// The sample scenario card (DECISIONS 329): the records of a working organisation, dated back from today, on top of the sample world and the sample setup. Only on a live organisation, since it works on the saved gifts.
function scenarioCard(v: View): string {
  if (!v.live || v.testOrg === false) return "";
  const ready = hasSample({ giftProjects: v.giftProjects ?? [], register: v.beneficiaries ?? { records: [], counters: {} } });
  return `<div class="card"><h2>Sample scenario</h2>
    <p class="muted">Makes the records of a working organisation from the sample gifts, dated back from today, so every part can be tried: gifts assigned long ago and just now, answers on time, late, refused and missing, allocations, partner steps on time and late, work waiting for review and sent back, a repeating report, messages in a partner's inbox and a Priority gift. It touches only the sample gifts (donors named Sample Supporter): your real gifts, records, workflows, benefit connections and settings are left exactly as they are, and Remove clears only the scenario's own records.</p>
    <div class="actions"><button class="primary" data-sample="scenario"${ready ? "" : " disabled"}>Load sample scenario</button><button data-sample="scenario-remove">Remove sample scenario</button></div>
    <p class="muted">${ready ? "The sample setup is loaded, so the scenario can be made." : "Load the sample setup first."}</p></div>`;
}

// The sample setup card (DECISIONS 168): one button loads invented partners, projects, clusters, beneficiaries and enrolments so the whole chain can be tried, and one removes exactly those.
function sampleCard(v: View): string { if (v.testOrg === false) return ""; // sample data belongs in a test organisation only (DECISIONS 363)
  const loaded = hasSample({ giftProjects: v.giftProjects ?? [], register: v.beneficiaries ?? { records: [], counters: {} } });
  // Rule (DECISIONS 416): in a signed-in sandbox, Remove is open while there is anything sample to take away, sample gifts left from before included. The demo keeps its built-in gifts.
  const removable = loaded || (v.live === true && v.workOrders.some((w) => (w.supporterName ?? "").startsWith("Sample Supporter")));
  return `<div class="card"><h2>Sample setup</h2>
    ${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    <p class="muted">Loads invented gifts, partners, projects with clusters, beneficiaries and households, and enrolments, so the whole journey can be tried without real data. It also adds any standard workflow that is missing. Nothing needs uploading. Everything it makes is marked as sample, and Remove takes away exactly that and nothing else: the sample gifts too, with everything done to them, so loading again starts from a fresh set. Real beneficiary data is never loaded this way.</p>
    <div class="actions"><button class="primary" data-sample="load"${loaded ? " disabled" : ""}>Load sample setup</button><button data-sample="remove"${removable ? "" : " disabled"}>Remove sample data</button></div>
    <p class="muted">${loaded ? "The sample setup is loaded." : "The sample setup is not loaded."}</p></div>`;
}

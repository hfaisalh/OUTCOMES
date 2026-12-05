/**
 * partner-home.ts
 *
 * What it does: the partner's own screen (DECISIONS 249, 250, 251). A top bar like the staff screens (brand, the partner, the page version, who is signed in, Sign out), the journey strip and gifts table that show how outcomes work, the figures for children, the partner's projects and profile, and its list of children.
 * Who calls it: app/main.ts when the session belongs to a partner. Depends on: the partner slice type and outcome rule (modules/13-partner-portal), partner-outcomes.ts and the waiting rule's words. Pure: it takes the slice and returns HTML.
 * Data flow: GET /api/outcomes answers a partner session with only that partner's slice, so nothing here can show another partner's data. Accepting or refusing a gift is in (partner-session.ts). Adding beneficiaries comes next.
 */

import { partnerOutcomes } from "../../modules/13-partner-portal/outcomes";
import type { PartnerSlice } from "../../modules/13-partner-portal/scope";
import { batchesHtml } from "./partner-batches";
import { beneficiariesCardHtml } from "./partner-beneficiaries";
import { agreementsCardHtml } from "./partner-agreements";
import { priceRequestsCardHtml } from "./partner-prices";
import { PARTNER_ACCESS } from "../../modules/13-partner-portal/partner-access";
import { peopleCardHtml } from "../shared/people-card";
import { pnuUi } from "./partner-people-session";
import { prqUi } from "./partner-prices-session";
import { costsCardHtml } from "./partner-costs";
import { profileCardHtml } from "./partner-profile";
import { journeyHtml, type PartnerUi } from "./partner-outcomes";
import { bellHtml, inboxHtml } from "./partner-inbox";
import { partnerDashboardHtml } from "./partner-dashboard";

// --- Helpers ---
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tile = (n: number, label: string): string => `<div class="metric"><b>${n}</b><span>${esc(label)}</span></div>`;

const clusterCount = (cs: { status: string }[]): string => { const n = cs.filter((c) => c.status === "active").length; return `${n} ${n === 1 ? "cluster" : "clusters"}`; };

// --- The screen ---
export function partnerHomeHtml(slice: PartnerSlice, who: string, version: string, ui: PartnerUi, canReturn = false): string {
  const gifts = partnerOutcomes(slice);
  const today = new Date().toISOString().slice(0, 10); // the date a new cost starts with
  const p = slice.partner;
  // Rule: a beneficiary is a person or a household. Both are counted and listed, so Enrolled can never be more than Beneficiaries. Waiting and Need details are about people only (a household has no admission decision).
  const all = slice.beneficiaries;
  const people = all.filter((b) => b.kind === "person");
  const enrolled = new Set(slice.enrolments.filter((e) => e.status === "active").map((e) => e.beneficiaryId));
  const waiting = people.filter((b) => b.eligibility === "ready" && !enrolled.has(b.id)).length;
  const review = people.filter((b) => b.eligibility === "review").length;

  const projects = slice.giftProjects.map((g) => `<li><b>${esc(g.name)}</b><span class="muted"> ${clusterCount(g.clusters ?? [])}</span></li>`).join("");

  // Rule (DECISIONS 421): the screen is marked with the person's role, so what the role cannot do is not offered (the server refuses it too), and the role is said in words.
  const role = slice.role ?? "admin";
  const roleLine = role === "admin" ? "" : `<p class="note" role="note">You are signed in as <b>${esc(slice.roleName ?? PARTNER_ACCESS.find((x) => x.id === role)?.name ?? "")}</b>: ${esc(slice.roleWhat ?? PARTNER_ACCESS.find((x) => x.id === role)?.what ?? "")}</p>`;
  return `<div class="phome" data-role="${role}">
    <header class="phome-bar"><div class="phome-brand"><img class="brand-mark" src="/brand/mark-light.svg" alt="" width="30" height="30"><span>AMAL Platform<small>${esc(p.name)}</small></span></div>
      <div class="phome-who">${slice.features?.["partnerDashboard"] === false ? "" : bellHtml(slice, ui)}<span class="badge-demo">${canReturn ? "Testing as partner" : "Partner"}</span><span class="ver" title="The version of this page. If it is not the latest, refresh the page.">${esc(version)}</span><span>${esc(who)}</span>${slice.otherSide ? `<button data-action="switch-side" title="Your organisation, where you delegate work to your own partners">Switch to: ${esc(slice.otherSide)}</button>` : ""}${canReturn ? `<button data-action="view-as" data-partner="">Back to staff</button>` : ""}<button data-action="sign-out">Sign out</button></div></header>
    <main class="phome-main">
      <h1>Welcome, ${esc(p.name)}</h1><p class="sub">Your gifts, beneficiaries and outcomes. You see only your own.</p>${roleLine}
      ${slice.features?.["partnerDashboard"] === false ? "" : inboxHtml(slice, ui)}
      ${slice.features?.["partnerDashboard"] === false ? "" : partnerDashboardHtml(slice, today)}
      ${journeyHtml(gifts)}
      <div class="metrics">${tile(all.length, "Beneficiaries")}${tile(enrolled.size, "Enrolled")}${tile(waiting, "Waiting for a vacancy")}${tile(review, "Need details")}</div>
      <div class="phome-grid">
        <div class="phome-col">${batchesHtml(gifts, ui, slice.superOrg)}
          ${beneficiariesCardHtml(slice, ui)}
          ${priceRequestsCardHtml(slice, prqUi.error)}
          ${agreementsCardHtml(slice, ui, today)}
          ${costsCardHtml(slice, ui, today)}</div>
        <aside class="phome-side">
          <section class="card"><h2>Your projects</h2>${projects ? `<ul class="phome-list">${projects}</ul>` : `<div class="empty">No project has been given to you yet.</div>`}</section>
          ${peopleCardHtml(slice.people, slice.roles ?? PARTNER_ACCESS, "pnu", pnuUi)}
          ${profileCardHtml(slice, ui.profile, ui.message)}
        </aside>
      </div>
    </main></div>`;
}

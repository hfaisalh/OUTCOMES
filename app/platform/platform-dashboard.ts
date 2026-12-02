/**
 * platform-dashboard.ts
 *
 * What it does: the OUTCOMES administrator's dashboard (DECISIONS 423), at the top of the platform console: the totals across every organisation (gifts, how many are assigned and complete, partners, beneficiaries, funders and proposals, people by type), then one row an organisation with the same figures, whether it is a sandbox, and when it was last used.
 * Who calls it: app/platform/platform-page.ts. Depends on: the organisation figures (modules/20-platform/org-metrics.ts) and the date helper. Pure: data in, HTML out.
 *
 * Rule (privacy): counts and dates only, never a donor, a beneficiary, a person's name or an amount, as the console never sees inside an organisation.
 */

import { totalsOf, type OrgMetrics } from "../../modules/20-platform/org-metrics";
import type { PlatformOrg } from "../shared/api";
import { shortDateTime } from "../shared/dates";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (x: number): string => x.toLocaleString("en-GB");
const pct = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–");

export function platformDashboardHtml(orgs: PlatformOrg[]): string {
  const withM = orgs.filter((o): o is PlatformOrg & { metrics: OrgMetrics } => o.metrics !== undefined);
  if (withM.length === 0) return "";
  const live = withM.filter((o) => o.kind !== "test");
  const t = totalsOf(live.map((o) => o.metrics));
  // Rule (DECISIONS 432): a tile is a number and one or two words; what it counts, and its detail, show on hover or keyboard focus and are read out by a screen reader.
  const tile = (value: string, label: string, sub: string) => `<div class="pfd-tile" tabindex="0" title="${esc(sub)}"><b>${value}</b><span>${esc(label)}</span><span class="sr-only">${esc(sub)}</span></div>`;
  const boxes = withM.length - live.length;
  const tiles = `<div class="pfd-tiles">${tile(n(live.length), "Organisations", `Live organisations. ${boxes} sandbox${boxes === 1 ? "" : "es"} not counted`)}${tile(n(t.gifts), "Gifts", `Gifts to fulfil, ${n(t.recurring)} of them recurring plans`)}${tile(pct(t.assigned, t.gifts), "Assigned", `Assigned to a partner: ${n(t.assigned)} of ${n(t.gifts)} gifts`)}${tile(pct(t.complete, t.gifts), "Complete", `${n(t.complete)} gifts complete`)}${tile(n(t.activePartners), "Partners", `Active partners, ${n(t.partners)} in all`)}${tile(n(t.served), "Beneficiaries", "Beneficiaries on the registers")}${tile(n(t.proposals), "Proposals", `Proposals, from ${n(t.funders)} funders`)}${tile(n(t.people.organisation + t.people.partner + t.people.funder), "People", `People who sign in: ${n(t.people.organisation)} staff, ${n(t.people.partner)} partner, ${n(t.people.funder)} funder`)}</div>`;
  const rows = withM.map((o) => { const m = o.metrics; return `<tr><th scope="row"><b>${esc(o.name)}</b>${o.kind === "test" ? ' <span class="pill unrouted">Sandbox</span>' : ""}</th><td class="num">${n(m.gifts)}</td><td class="num">${pct(m.assigned, m.gifts)}</td><td class="num">${pct(m.complete, m.gifts)}</td><td class="num">${n(m.activePartners)} of ${n(m.partners)}</td><td class="num">${n(m.served)}</td><td class="num">${n(m.proposals)}</td><td class="num">${n(m.people.organisation)} / ${n(m.people.partner)} / ${n(m.people.funder)}</td><td>${m.lastSignIn ? esc(shortDateTime(m.lastSignIn)) : '<span class="muted">Never</span>'}</td></tr>`; }).join("");
  return `<section class="card pfd" aria-labelledby="pfd-h"><h2 id="pfd-h" title="The totals leave sandboxes out. Counts and dates only: nothing about a donor, a beneficiary or a person.">Across organisations <span class="pv-i" aria-hidden="true">i</span><span class="sr-only">The totals leave sandboxes out. Counts and dates only: nothing about a donor, a beneficiary or a person.</span></h2>${tiles}
    <div class="tablewrap"><table class="pf-table"><thead><tr><th>Organisation</th><th class="num">Gifts</th><th class="num">Assigned</th><th class="num">Complete</th><th class="num">Partners active</th><th class="num">Beneficiaries</th><th class="num">Proposals</th><th class="num" title="Staff / partner / funder">People</th><th>Last sign-in</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

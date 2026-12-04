/**
 * platform-dashboard.ts
 *
 * What it does: the figures of the platform console's Organisations tab (DECISIONS 423, one table since DECISIONS 441): the totals across every organisation as short tiles, and for one organisation the cells of its row in the organisations table (gifts, how many are assigned and complete, partners, beneficiaries, proposals, people by type, last sign-in).
 * Who calls it: app/platform/platform-page.ts, which draws the one table of organisations. Depends on: the organisation figures (modules/20-platform/org-metrics.ts) and the date helper. Pure: data in, HTML out.
 *
 * Rule (privacy): counts and dates only, never a donor, a beneficiary, a person's name or an amount, as the console never sees inside an organisation.
 */

import { totalsOf, type OrgMetrics } from "../../modules/20-platform/org-metrics";
import type { PlatformOrg } from "../shared/api";
import { shortDateTime } from "../shared/dates";

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (x: number): string => x.toLocaleString("en-GB");
const pct = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–");

export const TOTALS_NOTE = "The totals leave sandboxes out. Counts and dates only: nothing about a donor, a beneficiary or a person.";

// --- The totals across the live organisations ---
export function platformTilesHtml(orgs: PlatformOrg[]): string {
  const withM = orgs.filter((o): o is PlatformOrg & { metrics: OrgMetrics } => o.metrics !== undefined);
  if (withM.length === 0) return "";
  const live = withM.filter((o) => o.kind === "production"); // Rule (DECISIONS 469): the totals count Live organisations only, not a Stage or a Sandbox
  const t = totalsOf(live.map((o) => o.metrics));
  // Rule (DECISIONS 432): a tile is a number and one or two words; what it counts, and its detail, show on hover or keyboard focus and are read out by a screen reader.
  const tile = (value: string, label: string, sub: string) => `<div class="pfd-tile" tabindex="0" title="${esc(sub)}"><b>${value}</b><span>${esc(label)}</span><span class="sr-only">${esc(sub)}</span></div>`;
  const boxes = withM.length - live.length;
  return `<div class="pfd-tiles">${tile(n(live.length), "Organisations", `Live organisations. ${boxes} in Stage or Sandbox not counted`)}${tile(n(t.gifts), "Gifts", `Gifts to fulfil, ${n(t.recurring)} of them recurring plans`)}${tile(pct(t.assigned, t.gifts), "Assigned", `Assigned to a partner: ${n(t.assigned)} of ${n(t.gifts)} gifts`)}${tile(pct(t.complete, t.gifts), "Complete", `${n(t.complete)} gifts complete`)}${tile(n(t.activePartners), "Partners", `Active partners, ${n(t.partners)} in all`)}${tile(n(t.served), "Beneficiaries", "Beneficiaries on the registers")}${tile(n(t.proposals), "Proposals", `Proposals, from ${n(t.funders)} funders`)}${tile(n(t.people.organisation + t.people.partner + t.people.funder), "People", `People who sign in: ${n(t.people.organisation)} staff, ${n(t.people.partner)} partner, ${n(t.people.funder)} funder`)}</div>`;
}

// --- One organisation's figures, as the cells of its row ---
// Rule (DECISIONS 511): the row keeps what is compared across organisations and fits one line. Beneficiaries, proposals, the people by type and the times are in the organisation's window.
const day = (iso: string): string => (iso ? `<span title="${esc(shortDateTime(iso))}">${esc(shortDateTime(iso).split(" ")[0] ?? "")}</span>` : '<span class="muted">Never</span>');
export const FIGURE_HEADS = `<th title="Gifts to fulfil: a recurring plan counts once">Gifts</th><th>Assigned</th><th>Complete</th><th title="Active partners, of all its partners">Partners</th><th title="Everyone who signs in: staff, partner and funder people">People</th><th>Last sign-in</th>`;
export function figureCells(o: PlatformOrg): string {
  const m = o.metrics;
  // An organisation whose figures were not sent shows what the list always knew.
  if (!m) return `<td>${n(o.gifts)}</td><td>–</td><td>–</td><td>${n(o.partners)}</td><td>${n(o.users)}</td><td><span class="muted">–</span></td>`;
  const p = m.people;
  return `<td>${n(m.gifts)}</td><td>${pct(m.assigned, m.gifts)}</td><td>${pct(m.complete, m.gifts)}</td><td>${n(m.activePartners)} of ${n(m.partners)}</td><td title="${n(p.organisation)} staff, ${n(p.partner)} partner, ${n(p.funder)} funder">${n(p.organisation + p.partner + p.funder)}</td><td>${day(m.lastSignIn ?? "")}</td>`;
}

// --- One organisation's figures in full, for its window ---
export function figuresHtml(o: PlatformOrg): string {
  const m = o.metrics;
  const f = (label: string, value: string): string => `<div class="f"><span>${label}</span><b>${value}</b></div>`;
  const time = (iso: string): string => (iso ? esc(shortDateTime(iso)) : "Never");
  const times = `${f("Last CRM pick-up", time(o.lastPickup))}${f("Last automatic run", time(o.lastRun))}`;
  if (!m) return `<div class="fgrid">${f("Gifts", n(o.gifts))}${f("Partners", n(o.partners))}${f("People", n(o.users))}${times}</div>`;
  return `<div class="fgrid">${f("Gifts", `${n(m.gifts)} <span class="muted">(${n(m.recurring)} recurring)</span>`)}${f("Assigned", `${pct(m.assigned, m.gifts)} <span class="muted">(${n(m.assigned)})</span>`)}${f("Complete", `${pct(m.complete, m.gifts)} <span class="muted">(${n(m.complete)})</span>`)}${f("Partners", `${n(m.activePartners)} active of ${n(m.partners)}`)}${f("Beneficiaries", n(m.served))}${f("Proposals", `${n(m.proposals)} <span class="muted">(${n(m.funders)} funders)</span>`)}${f("Staff", n(m.people.organisation))}${f("Partner people", n(m.people.partner))}${f("Funder people", n(m.people.funder))}${f("Last sign-in", time(m.lastSignIn ?? ""))}${times}</div>`;
}

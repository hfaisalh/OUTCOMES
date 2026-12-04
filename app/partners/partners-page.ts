/**
 * partners-page.ts
 *
 * What it does: draws the Partners page (DECISIONS 70, 76). A table of partners, one line each, with what matters at a glance, including the projects each
 * delivers and how many beneficiaries it has. A click on a partner opens its window (partner-window.ts) with its profile and structure. Projects and
 * beneficiaries have their own pages. Pure: it takes a View and returns HTML.
 * Who calls it: app/main.ts. Depends on: Module 6 (partners) and Module 5 (fill), and esc and View from pages.ts.
 */

import { introHtml } from "../shared/intro";
import { allocatable } from "../../modules/04b-commitments/commitments";
import { perPeriodRule } from "../../modules/05-outcomes/outcomes";
import { allocOptions, DUE_DILIGENCE, isActivePartner, PARTNER_STATUSES, rollupOf, SAMPLE_PARTNER_REFERENCE } from "../../modules/06-projects/projects";
import { esc, type View } from "../shared/pages";
import { standingsOf } from "../allocation/progress-page";

const meter = (used: number, places: number) => `<span class="meter" aria-hidden="true"><i style="width:${places > 0 ? Math.min(Math.round((used / places) * 100), 100) : 0}%"></i></span>`;

export function partnersPage(v: View): string {
  const partners = v.projects ?? [];
  const nodes = v.nodes ?? [];
  const outcomes = v.outcomes ?? [];
  const fws = v.frameworks ?? [];
  const today = v.today ?? "2026-01-01";
  const commitments = allocatable(v.workOrders, perPeriodRule(fws), today);
  const roll = rollupOf(nodes, outcomes, fws, v.outcomeAllocations ?? [], commitments, allocOptions(partners, v.graceDays, today, v.requireRef === true, v.giftProjects ?? []).policy);

  const head = `<h1>Partners</h1>
    ${introHtml(`A partner is whoever implements the job of a gift: an institute, a contractor, another charity or any type you add. Click a partner to open its profile and structure. The projects a partner delivers are set on the Projects page, and its beneficiaries are on the Beneficiaries page.`)}
    ${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    <div class="actions"><button class="primary" data-pf="new">New partner</button>${v.testOrg === false || partners.some((p) => p.reference === SAMPLE_PARTNER_REFERENCE) ? "" : `<button data-pf="sample" title="Adds an invented partner, active and approved, to try the system with. Nothing about it is real, and it can be removed.">Add a sample partner</button>`}</div>`;

  // Rule (DECISIONS 421): each row also says how the partner's work stands, read the way Allocation and Progress read it, so the figures never disagree: gifts assigned, waiting for its answer, late on a step, complete, and its people.
  const stand = standingsOf(v);
  const answered = new Set((v.confirmations?.records ?? []).map((c) => c.key));
  const work = (id: string) => {
    const mine = (v.assignments?.records ?? []).filter((a) => a.partnerId === id);
    const st = stand.filter((s) => s.partnerId === id);
    return { gifts: mine.length, toAnswer: mine.filter((a) => !answered.has(a.key)).length, late: st.filter((s) => (s.next?.lateDays ?? 0) > 0).length, complete: st.filter((s) => s.complete).length, people: (v.logins ?? []).filter((l) => l.role === "partner" && l.partnerId === id).length };
  };
  const rows = partners.map((p) => {
    const w = work(p.id);
    const r = roll.byProject.get(p.id) ?? { places: 0, used: 0, beneficiaries: 0 };
    const live = isActivePartner(p, today);
    const items = (p.itemIds ?? []).length;
    const projects = (v.giftProjects ?? []).filter((g) => g.partnerIds.includes(p.id)).map((g) => g.name);
    return `<tr class="rowlink" data-pf="open" data-id="${esc(p.id)}" tabindex="0"><td><b>${esc(p.name)}</b>${p.reference ? ` <span class="muted">${esc(p.reference)}</span>` : ""}</td><td>${esc(p.type ?? "")}</td>
      <td><span class="pill ${live ? "ok" : "review"}">${esc(PARTNER_STATUSES.find((s) => s.id === (p.status ?? "pending"))?.label ?? "")}</span></td>
      <td><span class="pill ${p.ddStatus === "approved" ? "ok" : "review"}">${esc(DUE_DILIGENCE.find((d) => d.id === (p.ddStatus ?? "none"))?.label ?? "")}</span></td>
      <td title="${esc(projects.join(", "))}">${projects.length ? `${esc(projects.slice(0, 2).join(", "))}${projects.length > 2 ? ` <span class="pill" aria-label="and ${projects.length - 2} more projects">+${projects.length - 2}</span>` : ""}` : '<span class="muted">None</span>'}</td><td>${items ? `${items} item${items === 1 ? "" : "s"}` : "Any item"}</td><td>${p.capacity === undefined ? "" : p.capacity}</td><td>${r.beneficiaries}</td><td>${r.used} of ${r.places} ${meter(r.used, r.places)}</td><td>${(p.contacts ?? [])[0]?.name ? esc((p.contacts ?? [])[0]?.name ?? "") : ""}</td>
      <td class="num">${w.gifts}</td><td class="num">${w.toAnswer ? `<span class="pill unrouted">${w.toAnswer} to answer</span>` : "0"}</td><td class="num">${w.late ? `<span class="pill review">${w.late} late</span>` : "0"}</td><td class="num">${w.complete}</td><td class="num">${w.people || '<span class="muted">None</span>'}</td></tr>`;
  }).join("");
  const table = partners.length
    ? `<div class="card"><div class="twrap"><table class="ptable"><thead><tr><th>Partner</th><th>Type</th><th>Status</th><th>Due diligence</th><th>Projects</th><th>Delivers</th><th>Capacity</th><th>Beneficiaries</th><th>Sponsored of units</th><th>Main contact</th><th class="num">Gifts</th><th class="num">To answer</th><th class="num">Late</th><th class="num">Complete</th><th class="num">People</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="muted">A partner takes gifts only when it is Active and its due diligence is Approved.</p></div>`
    : `<div class="card empty">No partners yet. Click New partner to add the first.</div>`;
  return `${head}${table}`;
}

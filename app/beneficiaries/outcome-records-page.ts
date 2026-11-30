/**
 * outcome-records-page.ts
 *
 * What it does: draws the Outcomes list (DECISIONS 197), one line for each outcome a gift has created (OUT-0001): what was funded, the type, project, who delivers it, who gave, the plan, how far funded, a small pie for each
 * of twelve months, the stage and an active or ended circle. Filters (project, type, under-funded, failed payments, ended) and a search by reference, benefit, donor, partner or project. A click on a heading sorts by it.
 * It uses the same words, icons and pies as the Gifts and Beneficiaries lists. Pure: it takes a View and returns HTML.
 * Who calls it: app/main.ts. Depends on: modules/10-outcome-records, modules/07-beneficiaries (commitmentsFor, normName), outcomes.ts, itemRulesOf (the type of a benefit), gifts-page.ts (icons) and esc and View from pages.ts.
 */

import { introHtml } from "../shared/intro";
import { commitmentsFor, giftKeyOfAllocationKey } from "../../modules/07-beneficiaries/implementation";
import { normName } from "../../modules/07-beneficiaries/beneficiaries";
import { itemRulesOf } from "../../modules/07-beneficiaries/enrolments";
import { monthsAround, perPeriodRule, type UnitStatus } from "../../modules/05-outcomes/outcomes";
import { unitsOfItem } from "../../modules/02-project-rules/benefits";
import type { SavedFeatures } from "../../modules/02-project-rules/kind-features";
import { outcomeRows, type OutcomeRow } from "../../modules/10-outcome-records/outcome-records";
import { icon, SYMBOL } from "../gifts/gifts-page";
import { SYM } from "../shared/symbols";
import { siteOptions } from "../../modules/06-projects/institutes";
import { esc, type View } from "../shared/pages";

const MAX_ROWS = 300;
const NAME = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const KEY: [string, string][] = [["p", "Paid"], ["e", "Expected"], ["m", "Missed"], ["g", "Unfilled"]];
export const NO_OUTCOME_FILTER = { text: "", project: "", type: "", show: "" as "" | "underfunded" | "missed" | "ended" };

// One small pie for a month: a slice for each unit of the whole outcome, coloured by what its gift did that month. A thin ring marks the edge so a white (unfilled) unit still shows.
function pie(slots: { status: UnitStatus | "g" }[], label: string): string {
  const n = slots.length;
  // Rule (decision 201): an item of one unit has nothing to slice, so it is a rounded square, not a pie.
  if (n === 1) return `<svg class="mpie" viewBox="0 0 24 24" width="24" height="24" role="img" aria-label="${esc(label)}"><rect class="ring" x="1.2" y="1.2" width="21.6" height="21.6" rx="7" stroke-width=".7"/><rect class="sq ${slots[0]?.status}" x="4" y="4" width="16" height="16" rx="5"/></svg>`;
  const R = 9, C = 2 * Math.PI * R;
  const arcs = slots.map((sl, i) => { const len = C / n; return `<circle class="seg ${sl.status}" cx="12" cy="12" r="${R}" fill="none" stroke-width="6" stroke-dasharray="${n === 1 ? C : Math.max(len - 1.2, 0.5)} ${C}" stroke-dashoffset="${-i * len}" transform="rotate(-90 12 12)"/>`; });
  return `<svg class="mpie" viewBox="0 0 24 24" width="24" height="24" role="img" aria-label="${esc(label)}"><circle class="ring" cx="12" cy="12" r="11.7" stroke-width=".7"/><circle class="ring" cx="12" cy="12" r="6.3" stroke-width=".7"/>${arcs.join("")}</svg>`;
}

export function outcomeRecordsPage(v: View): string {
  const f = v.outcomeRecFilter ?? NO_OUTCOME_FILTER;
  const today = v.today ?? "2026-01-01";
  const fws = v.frameworks ?? [];
  const projects = v.giftProjects ?? [];
  const stockName = (id: string): string => (v.allocations?.stock ?? []).find((s) => s.id === id)?.name ?? "";
  const months = monthsAround(today, 5, 6);
  const itemName = new Map((v.workOrders ?? []).map((w) => [w.itemId, w.itemName]));
  const itemFw = new Map<string, string>();
  for (const w of v.workOrders ?? []) if (w.frameworkId && !itemFw.has(w.itemId)) itemFw.set(w.itemId, w.frameworkId);
  const whole = (itemId: string): number => unitsOfItem(v.itemUnits, itemId, fws.find((x) => x.id === itemFw.get(itemId))?.unitsPerBeneficiary ?? 1);
  const partnerOfKey = new Map((v.assignments?.records ?? []).map((x) => [x.key, x.partnerId]));
  const partnerName = (id: string): string => (v.projects ?? []).find((p) => p.id === id)?.name ?? id;
  const typeOf = (itemId: string): string => itemRulesOf(v.itemKinds ?? {}, (v.kindFeatures ?? {}) as SavedFeatures, itemId, itemName.get(itemId) ?? "")?.kindLabel ?? "No type yet";
  const projectName = (id: string): string => projects.find((p) => p.id === id)?.name ?? "";
  const all = outcomeRows({ allocations: v.allocations?.records ?? [], commitments: commitmentsFor(v.workOrders ?? [], perPeriodRule(fws), today), partnerOf: (k) => partnerOfKey.get(k) ?? "", whole, months, today });

  // Rule: the search finds an outcome by its reference, benefit, donor, partner or project.
  const text = normName(f.text);
  const matches = (r: OutcomeRow): boolean => text === "" || normName(`${r.ref} ${itemName.get(r.itemId) ?? ""} ${r.contributors.map((c) => c.gift?.donor ?? "").join(" ")} ${partnerName(r.partnerId)} ${projectName(r.giftProjectId)}`).includes(text);
  const showOk = (r: OutcomeRow): boolean => (f.show === "" ? true : f.show === "underfunded" ? r.live && r.funded < 100 : f.show === "missed" ? r.missed > 0 : !r.live);
  const list = all.filter((r) => matches(r) && (f.project === "" || r.giftProjectId === f.project) && (f.type === "" || typeOf(r.itemId) === f.type) && showOk(r));
  // Tiles (DECISIONS 224): count under the search and the drop-downs but not under the tile chosen, and a tile that counts a group shows just that group.
  const base = all.filter((r) => matches(r) && (f.project === "" || r.giftProjectId === f.project) && (f.type === "" || typeOf(r.itemId) === f.type));
  const underN = base.filter((r) => r.live && r.funded < 100).length, missN = base.filter((r) => r.missed > 0).length, endN = base.filter((r) => !r.live).length, liveN = base.length - endN;
  const small = (n: number, label: string): string => `<span class="sm"><b>${n}</b> ${label}</span>`;
  const tile = (mode: string, cls: string, inner: string): string => `<button type="button" class="metric tile${cls}" data-orshow="${mode}" aria-pressed="${f.show === mode ? "true" : "false"}">${inner}</button>`;
  const tiles = `<div class="metrics">${tile("", "", `<b>${base.length}</b><span>Outcomes</span><div class="smrow">${small(liveN, "live")}${small(endN, "ended")}</div>`)}
    ${tile("underfunded", underN ? " warn" : "", `<b>${underN}</b><span>Under-funded</span><div class="smrow">${small(underN, "live, not fully funded")}</div>`)}
    ${tile("missed", missN ? " warn" : "", `<b>${missN}</b><span>Failed payments</span><div class="smrow">${small(missN, "with a missed month")}</div>`)}
    ${tile("ended", "", `<b>${endN}</b><span>Ended</span><div class="smrow">${small(endN, "no longer live")}</div>`)}</div>`;

  // Rule: a click on a heading sorts by it, a second click reverses it. Empty values go last either way.
  const sort = v.outcomeRecSort;
  const sortValue = (r: OutcomeRow, key: string): string | number | null => {
    switch (key) {
      case "ref": return r.ref;
      case "benefit": return (itemName.get(r.itemId) ?? "").toLowerCase();
      case "type": return typeOf(r.itemId).toLowerCase();
      case "project": return projectName(r.giftProjectId).toLowerCase() || null;
      case "partner": return partnerName(r.partnerId).toLowerCase() || null;
      case "donor": return r.gift ? r.gift.donor.toLowerCase() : null;
      case "plan": return r.gift ? (r.gift.once ? 1 : r.gift.planned ? r.gift.paid / r.gift.planned : 0) : null;
      case "funded": return r.funded;
      case "stage": return r.live ? 1 : 0;
      default: return null;
    }
  };
  if (sort && sort.key !== "") {
    const dir = sort.dir === "desc" ? -1 : 1;
    list.sort((a, b) => { const x = sortValue(a, sort.key), y = sortValue(b, sort.key); if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1; return (x < y ? -1 : x > y ? 1 : 0) * dir; });
  }

  const planOf = (g: NonNullable<OutcomeRow["gift"]>): string => (g.once ? `${g.paid}/${g.planned ?? 1}` : `${g.paid}/${g.planned ?? "∞"}`);
  // Rule (DECISIONS 375): where an outcome was delivered, so an institute can add up what it received.
  const sites = siteOptions(projects);
  const placeOf = new Map((v.allocations?.records ?? []).filter((p) => p.atSite).map((p) => [p.outcomeRef, p.atSite as string]));
  const placeCell = (r: OutcomeRow): string => `<select data-alc="site" data-outcome="${esc(r.ref)}" aria-label="Where ${esc(r.ref)} was delivered"${r.live ? "" : " disabled"}><option value="">Not said</option>${sites.map((s) => `<option value="${esc(s.key)}"${placeOf.get(r.ref) === s.key ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select>`;
  const rows = list.slice(0, MAX_ROWS).map((r) => {
    const g = r.gift;
    // Rule (DECISIONS 341): a shared outcome lists how many donors fund it, with their names in the hover text.
    const donors = r.contributors.filter((c) => c.live && c.gift);
    const shared = donors.length > 1;
    const donor = shared ? `${icon("rec", SYMBOL.recurring, "Shared by several gifts")} ${donors.length} donors` : g ? `${icon(g.once ? "one" : "rec", g.once ? SYMBOL.one : SYMBOL.recurring, g.once ? "One payment" : "Recurring gift")} ${esc(g.donor)}` : "";
    const stage = r.live ? `<span class="pill stage st-allocated" title="Allocated to ${esc(partnerName(r.partnerId) || "a partner")}">Allocated</span>` : `<span class="pill muted" title="${esc(r.why)}">Ended</span>`;
    const status = r.live ? `<span class="dot on" role="img" title="Live" aria-label="Live"></span>` : `<span class="dot off" role="img" title="${esc(`Ended ${r.endedOn}: ${r.why}`)}" aria-label="Ended"></span>`;
    return `<tr class="rowlink" data-gift-open="${esc(giftKeyOfAllocationKey(r.key))}" tabindex="0" title="Open the gift"><td class="nm"><span class="refbox">${esc(r.ref)}</span> <button type="button" class="linkish" data-tl-open="outcome:${esc(r.ref)}" aria-label="History of outcome ${esc(r.ref)}">History</button>${r.stockId ? ` <span class="muted">${esc(stockName(r.stockId))}</span>` : ""}</td><td class="clip">${esc(itemName.get(r.itemId) ?? r.itemId)}</td><td>${esc(typeOf(r.itemId))}</td><td>${esc(projectName(r.giftProjectId))}</td><td>${esc(partnerName(r.partnerId))}</td>${sites.length ? `<td>${placeCell(r)}</td>` : ""}<td class="dn" title="${esc(shared ? donors.map((c) => `${c.gift?.donor ?? ""} (${c.parts} unit${c.parts === 1 ? "" : "s"})`).join(", ") : g?.donor ?? "")}">${donor}</td><td class="num">${shared ? "" : g ? planOf(g) : ""}</td><td class="num" title="${r.parts} of the ${r.whole} units that make one whole outcome, counting only the instalments paid so far">${r.funded}%</td>${r.cells.map((c) => `<td class="m">${pie(c.slots, `${NAME[Number(c.month.slice(5, 7)) - 1]} ${c.month.slice(0, 4)}`)}</td>`).join("")}<td>${stage}</td><td class="c st">${status}</td></tr>`;
  }).join("");
  const th = (key: string, label: string, cls = "", tip = ""): string => `<th${cls ? ` class="${cls}"` : ""}${tip ? ` title="${esc(tip)}"` : ""}><button type="button" class="sortbtn" data-orsort="${key}">${label}${sort?.key === key ? (sort.dir === "desc" ? " ▼" : " ▲") : ""}</button></th>`;
  const head = `<thead><tr>${th("ref", "Outcome")}${th("benefit", "Benefit")}${th("type", "Type")}${th("project", "Project")}${th("partner", "Partner")}${sites.length ? "<th>Delivered at</th>" : ""}${th("donor", "Donor")}${th("plan", "Plan")}${th("funded", "Funded", "num", "The units the gift holds out of the units that make one whole outcome, counting only the instalments paid so far")}${months.map((m) => `<th class="m${m === today.slice(0, 7) ? " now" : ""}">${NAME[Number(m.slice(5, 7)) - 1]}</th>`).join("")}${th("stage", "Stage")}<th>Status</th></tr></thead>`;
  // The key sits in a disclosure, as on Gifts (DECISIONS 223).
  const legend = `<p class="keyline muted" role="note" aria-label="Key to the symbols">${SYM.info} Key: ${SYMBOL.recurring} recurring &nbsp; ${SYMBOL.one} one payment &nbsp; <span class="dot on"></span> active &nbsp; <span class="dot off"></span> inactive &nbsp;|&nbsp; ${KEY.map(([s, t]) => `<span class="keyitem"><span class="sw ${s}"></span>${t}</span>`).join(" ")}</p>`;
  const sel = (x: string, val: string): string => (x === val ? " selected" : "");
  const types = [...new Set(all.map((r) => typeOf(r.itemId)))].sort();
  const filters = `<div class="filters"><select data-orf="project" aria-label="Project"><option value="">All projects</option>${projects.map((p) => `<option value="${esc(p.id)}"${sel(f.project, p.id)}>${esc(p.name)}</option>`).join("")}</select>
    <select data-orf="type" aria-label="Type"><option value="">All types</option>${types.map((t) => `<option value="${esc(t)}"${sel(f.type, t)}>${esc(t)}</option>`).join("")}</select>
    <select data-orf="show" aria-label="Show"><option value="">All</option><option value="underfunded"${sel(f.show, "underfunded")}>Under-funded</option><option value="missed"${sel(f.show, "missed")}>Failed payments</option><option value="ended"${sel(f.show, "ended")}>Ended</option></select>
    <span class="searchbox">${SYM.search}<input type="search" data-orf="text" value="${esc(f.text)}" placeholder="Search outcome, benefit, donor, partner or project" aria-label="Search" /></span></div>`;
  return `<h1>Outcomes</h1>
    ${introHtml(`What gifts have created where the gift comes first (a pump, a camp) or there is no beneficiary (a mosque). Each is one outcome with its own reference. Gifts that together fund one outcome share it, and its donors are counted. Open a row for the gift. Stages after allocation (delivered, confirmed, reported) come later.`)}
    ${v.message ? `<div class="note">${esc(v.message)}</div>` : ""}
    ${all.length === 0 ? "" : tiles}
    ${filters}
    ${all.length === 0 ? '<div class="empty">No outcomes yet. They appear when Allocate matches a gift to a benefit where the gift comes first, or that has no beneficiary.</div>' : list.length === 0 ? '<div class="empty">Nothing matches.</div>' : `${legend}<div class="tablewrap regwrap"><table class="octable regtable">${head}<tbody>${rows}</tbody></table></div>
    <p class="muted">${list.length} of ${all.length} outcomes${list.length > MAX_ROWS ? `, the first ${MAX_ROWS} shown` : ""}.</p>`}`;
}

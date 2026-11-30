/**
 * received.ts
 *
 * What it does: adds up what one institute has received (DECISIONS 375): for each benefit and delivering partner, the people enrolled, the outcomes delivered there, the gifts behind them and their value for reference. Also the request that says where an outcome was delivered.
 * Who calls it: the cluster window's Benefits received tab (app/projects/institute-tab.ts), the server and the demo (alc-site). Depends on: institutes.ts, runner.ts and the allocation types. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the institute, the enrolments, allocations and gift payments in; one row for each benefit and partner out.
 *
 * Rules:
 * - Rule: sponsorships count where their cluster takes place. An outcome counts where it was said to be delivered, else where its parked outcome's cluster takes place.
 * - Rule: only what is current counts: active enrolments and allocations. History is not added up.
 * - Rule: value is for reference only, not accounting. It is the payments received so far of the gifts, shared by the units each place holds, kept apart for each currency.
 * - Rule: the delivering partner of a sponsorship runs the cluster (runner.ts); of an outcome it is the partner the gift is assigned to.
 */

import { siteOfCluster, siteOptions } from "../06-projects/institutes.js";
import { runnerOf } from "../06-projects/runner.js";
import type { GiftProject } from "../06-projects/projects.js";
import type { Beneficiary } from "../07-beneficiaries/beneficiaries.js";
import type { Enrolment } from "../07-beneficiaries/enrolments.js";
import { isActive, type Allocation, type Allocations } from "./allocation.js";

export interface Payment { key: string; subscriptionId?: string; amount?: number; lineTotal?: number; quantity?: number; currency?: string; status?: string }
export interface ReceivedInput { giftProjects: GiftProject[]; enrolments: Enrolment[]; beneficiaries: Beneficiary[]; allocations: Allocations; assignments: { key: string; partnerId: string }[]; payments: Payment[] }
export interface ReceivedRow { itemId: string; partnerId: string; people: number; outcomes: number; gifts: number; value: Record<string, number> }

export function benefitsReceived(site: string, a: ReceivedInput): ReceivedRow[] {
  const rows = new Map<string, { itemId: string; partnerId: string; people: Set<string>; outcomes: Set<string>; gifts: Set<string>; value: Record<string, number> }>();
  const row = (itemId: string, partnerId: string) => {
    const k = `${itemId}|${partnerId}`;
    const r = rows.get(k) ?? { itemId, partnerId, people: new Set<string>(), outcomes: new Set<string>(), gifts: new Set<string>(), value: {} };
    rows.set(k, r);
    return r;
  };
  const active = a.allocations.records.filter(isActive);
  // The payments of each gift, by the key an allocation uses, and the units it holds in all.
  const paid = new Map<string, Payment[]>();
  for (const w of a.payments) if (w.status !== "excluded") { const k = w.subscriptionId ? `sub:${w.subscriptionId}` : w.key; paid.set(k, [...(paid.get(k) ?? []), w]); }
  const units = new Map<string, number>();
  for (const p of active) units.set(p.key, (units.get(p.key) ?? 0) + p.parts);
  const count = (r: ReturnType<typeof row>, p: Allocation): void => {
    r.gifts.add(p.key);
    const share = p.parts / Math.max(1, units.get(p.key) ?? p.parts);
    for (const w of paid.get(p.key) ?? []) { const c = w.currency ?? ""; r.value[c] = (r.value[c] ?? 0) + (w.lineTotal ?? (w.amount ?? 0) * (w.quantity ?? 1)) * share; }
  };

  // Sponsorships and other enrolments at this institute.
  const record = new Map(a.beneficiaries.map((b) => [b.id, b.partnerId]));
  const here = new Map<string, ReturnType<typeof row>>();
  for (const e of a.enrolments) {
    if (e.status !== "active" || e.role !== "" || siteOfCluster(a.giftProjects, e.giftProjectId, e.clusterId) !== site) continue;
    const r = row(e.itemId, runnerOf(a.giftProjects.find((g) => g.id === e.giftProjectId), e.clusterId, record.get(e.beneficiaryId) ?? ""));
    r.people.add(e.beneficiaryId);
    here.set(e.id, r);
  }
  for (const p of active) { const r = p.kind === "beneficiary" ? here.get(p.enrolmentId) : undefined; if (r) count(r, p); }

  // Outcomes delivered here.
  const said = new Map(active.filter((p) => p.atSite).map((p) => [p.outcomeRef, p.atSite as string]));
  const stock = new Map((a.allocations.stock ?? []).map((s) => [s.id, s]));
  const partnerOf = new Map(a.assignments.map((x) => [x.key, x.partnerId]));
  const known = new Set(siteOptions(a.giftProjects).map((s) => s.key));
  for (const p of active) {
    if (p.kind !== "outcome") continue;
    const parked = p.stockId ? stock.get(p.stockId) : undefined;
    const chosen = said.get(p.outcomeRef) ?? "";
    const at = known.has(chosen) ? chosen : parked && parked.clusterId !== "" ? siteOfCluster(a.giftProjects, parked.giftProjectId, parked.clusterId) : "";
    if (at !== site) continue;
    const r = row(p.itemId, partnerOf.get(p.key) ?? parked?.partnerId ?? "");
    r.outcomes.add(p.outcomeRef);
    count(r, p);
  }
  return [...rows.values()].map((r) => ({ itemId: r.itemId, partnerId: r.partnerId, people: r.people.size, outcomes: r.outcomes.size, gifts: r.gifts.size, value: r.value })).sort((x, y) => x.itemId.localeCompare(y.itemId) || x.partnerId.localeCompare(y.partnerId));
}

// A person says where an outcome was delivered ("" takes it back). Every gift of a shared outcome is marked. Returns null for another request.
export function applySiteAction(giftProjects: GiftProject[], existing: Allocations, body: Record<string, unknown>): { value: Allocations; message?: string } | { error: string } | null {
  if (body["action"] !== "alc-site") return null;
  const ref = typeof body["outcomeRef"] === "string" ? body["outcomeRef"] : "";
  const site = typeof body["atSite"] === "string" ? body["atSite"] : "";
  if (ref === "" || !existing.records.some((p) => p.kind === "outcome" && p.outcomeRef === ref)) return { error: "That outcome was not found." };
  if (site !== "" && !siteOptions(giftProjects).some((s) => s.key === site)) return { error: "That institute was not found." };
  const records = existing.records.map((p) => { if (p.kind !== "outcome" || p.outcomeRef !== ref) return p; const { atSite: _gone, ...rest } = p; return site === "" ? rest : { ...rest, atSite: site }; });
  return { value: { ...existing, records }, message: site === "" ? "The place was cleared." : "Saved where it was delivered." };
}

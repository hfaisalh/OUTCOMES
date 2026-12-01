/**
 * donor-match.ts
 *
 * What it does: finds Salesforce donors who are probably a CRM donor, from every order in the CRM files (the current site and the old one), and failing that by name (DECISIONS 403).
 * Who calls it: app/session/donor-finder.ts. Depends on: matching.ts. Pure.
 * Data flow: the Salesforce gift lines, the CRM donation lines, the old site's donations and the donor numbers to look for in; one suggestion for each donor with evidence out. Nothing is joined here.
 *
 * Rules:
 * - Rule: order evidence is the same order number, on the same country's site, with dates within the order days setting.
 * - Rule: dates are read the way each site writes them: the USA site month first, the others day first.
 * - Rule: with no order evidence, a name that belongs to exactly one CRM donor is suggested. "Anonymous" is never matched by name.
 * - Rule: with contact files, email and phone also point to a CRM donor, and email, phone and postcode are compared (DECISIONS 405).
 * - Rule: a match is clear when the name is the very same, nothing points to a second donor, and an order number, email, phone or postcode agrees too. Details that were compared and all disagree stop it being clear.
 */

import { donorOf, norm, person } from "./matching.js";
import type { SfRecord } from "./files.js";
import { compare, type Contacts, type Verdict } from "./donor-contacts.js";

export type NameMatch = "same" | "part" | "different" | "unknown";
export interface DonorMatch {
  donorNo: string; sfName: string; crmId: string; crmName: string;
  orders: number; // shared order numbers on the current site
  oldOrders: number; // shared order numbers on the old site
  name: NameMatch;
  others: number; // other CRM donors the order numbers also point to
  email?: Verdict; phone?: Verdict; postcode?: Verdict; // only the verdict is kept, never the detail
  answer?: "same" | "different";
  answeredAt?: string;
  by?: "auto"; // joined by the rule, not by a person
  noAuto?: boolean; // a person undid it, so the rule leaves it alone
}

export function isClear(m: DonorMatch): boolean {
  const compared = [m.email, m.phone, m.postcode].filter((v) => v !== undefined);
  const agrees = compared.includes("same");
  if (m.name !== "same" || m.others > 0 || (compared.length >= 2 && !agrees)) return false;
  return m.orders + m.oldOrders > 0 || agrees;
}

// --- Reading orders ---
type Orders = Map<string, { day: string; id: string }[]>;
const siteOf = (donorNo: string): string => (donorNo.startsWith("US") ? "US" : donorNo.startsWith("AU") ? "AU" : "GB");
const fileSite = (site: string): string => (norm(site).startsWith("us") ? "US" : norm(site).startsWith("au") ? "AU" : "GB");

export function dayOf(text: string, monthFirst: boolean): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text.trim());
  if (iso) return iso[0];
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(text.trim());
  if (!m) return "";
  const [day, month] = monthFirst ? [m[2], m[1]] : [m[1], m[2]];
  return `${m[3]}-${month}-${day}`;
}

function ordersOf(rows: SfRecord[], order: string, id: string, dates: string[]): Orders {
  const out: Orders = new Map();
  for (const r of rows) {
    const no = (r[order] ?? "").trim(), donor = (r[id] ?? "").trim(), site = fileSite(r["Site"] ?? "");
    if (no === "" || donor === "" || donor === "0") continue;
    const day = dates.map((d) => dayOf(r[d] ?? "", site === "US")).find((d) => d !== "") ?? "";
    if (day !== "") out.set(`${site}|${no}`, [...(out.get(`${site}|${no}`) ?? []), { day, id: donor }]);
  }
  return out;
}

// --- Comparing names ---
const words = (name: string): string[] => person(name).split(/[^\p{L}]+/u).filter((w) => w.length > 2);
export function nameMatch(sf: string, crm: string[]): NameMatch {
  const mine = person(sf);
  if (crm.length === 0 || mine === "" || mine === "anonymous") return "unknown";
  if (crm.some((c) => person(c) === mine)) return "same";
  return crm.some((c) => words(c).some((w) => words(sf).includes(w))) ? "part" : "different";
}

const near = (a: string, b: string, days: number): boolean => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) <= days * 86400000;

export interface MatchInput { sf: SfRecord[]; crmLines: SfRecord[]; oldSite: SfRecord[]; wanted: Set<string>; days: number; crmNames?: Map<string, string>; sfDetails?: Contacts; crmDetails?: Contacts }

export function findDonorMatches({ sf, crmLines, oldSite, wanted, days, crmNames, sfDetails = new Map(), crmDetails = new Map() }: MatchInput): DonorMatch[] {
  // Each email and phone to the CRM donors who use it.
  const byDetail = new Map<string, Set<string>>();
  for (const [id, c] of crmDetails) for (const key of [...c.emails, ...c.phones]) byDetail.set(key, (byDetail.get(key) ?? new Set()).add(id));
  const current = ordersOf(crmLines, "Order No", "Donor ID", ["Payment Date"]);
  const old = ordersOf(oldSite, "Source order no", "CRM donor ID", ["Paid date", "Order date"]);

  // CRM donor to the names seen for it, and each name to the donors who use it.
  const names = new Map<string, Set<string>>(), byName = new Map<string, Set<string>>();
  const seeName = (id: string, name: string): void => {
    if (id === "" || person(name) === "") return;
    names.set(id, (names.get(id) ?? new Set()).add(name));
    byName.set(person(name), (byName.get(person(name)) ?? new Set()).add(id));
  };
  for (const r of crmLines) seeName((r["Donor ID"] ?? "").trim(), `${r["First Name (Billing)"] ?? ""} ${r["Last Name (Billing)"] ?? ""}`.trim());
  for (const [id, name] of crmNames ?? []) seeName(id, name);

  // Each wanted donor: the name, and the order numbers shared with each CRM donor.
  const found = new Map<string, { name: string; ids: Map<string, { now: Set<string>; old: Set<string> }> }>();
  for (const g of sf) {
    const { no, name } = donorOf(g["Legacy Donor Name"] ?? "");
    if (!wanted.has(no)) continue;
    const entry = found.get(no) ?? { name, ids: new Map() };
    found.set(no, entry);
    const order = (g["Website Order Id"] ?? "").trim(), day = dayOf(g["Donation Date"] ?? "", false);
    if (order === "" || day === "") continue;
    for (const [table, kind] of [[current, "now"], [old, "old"]] as const) {
      for (const hit of table.get(`${siteOf(no)}|${order}`) ?? []) {
        if (!near(hit.day, day, days)) continue;
        const e = entry.ids.get(hit.id) ?? { now: new Set<string>(), old: new Set<string>() };
        e[kind].add(order);
        entry.ids.set(hit.id, e);
      }
    }
  }

  const out: DonorMatch[] = [];
  for (const [donorNo, { name, ids }] of found) {
    const best = [...ids].sort((a, b) => b[1].now.size + b[1].old.size - (a[1].now.size + a[1].old.size) || a[0].localeCompare(b[0]))[0];
    const named = person(name) === "anonymous" ? new Set<string>() : byName.get(person(name)) ?? new Set<string>();
    const mine = sfDetails.get(donorNo);
    const shares = new Set([...(mine?.emails ?? []), ...(mine?.phones ?? [])].flatMap((k) => [...(byDetail.get(k) ?? [])]));
    // Without an order number: the donor with the same email or phone (the same name first), else the one donor with that name.
    const preferred = [...shares].filter((id) => named.has(id));
    const detail = preferred.length ? preferred : [...shares];
    const crmId = best?.[0] ?? detail.sort()[0] ?? (named.size === 1 ? [...named][0]! : "");
    if (crmId === "") continue;
    const seen = [...(names.get(crmId) ?? [])];
    out.push({ donorNo, sfName: name, crmId, crmName: seen.find((n) => person(n) === person(name)) ?? seen[0] ?? "", orders: best?.[1].now.size ?? 0, oldOrders: best?.[1].old.size ?? 0, name: nameMatch(name, seen), others: Math.max(0, (best ? ids.size : detail.length) - 1), ...compare(mine, crmDetails.get(crmId)) });
  }
  return out.sort((a, b) => Number(isClear(b)) - Number(isClear(a)) || a.sfName.localeCompare(b.sfName));
}

// --- Recognising the CRM files by their headings ---
export function recogniseCrmOrders(files: SfRecord[][], others = 0): { crmLines: SfRecord[]; oldSite: SfRecord[]; problems: string[] } {
  const has = (f: SfRecord[], columns: string[]): boolean => columns.every((c) => c in (f[0] ?? {}));
  const lines = files.filter((f) => has(f, ["Order No", "Donor ID", "Payment Date", "Site"]));
  const old = files.filter((f) => has(f, ["Source order no", "CRM donor ID", "Site"]));
  const problems: string[] = [];
  if (lines.length === 0) problems.push("Choose the CRM Donation lines file, with Order No, Donor ID, Payment Date and Site.");
  if (lines.length + old.length + others < files.length) problems.push("One file is not one this screen reads. It was left out.");
  return { crmLines: lines.flat(), oldSite: old.flat(), problems };
}

/**
 * matching.ts
 *
 * What it does: recognises what Salesforce and the CRM both hold: the same gift, the same donor and the same benefit (DECISIONS 386).
 * Who calls it: adapter.ts. Depends on: files.ts and the work order type only. Pure.
 *
 * Rules:
 * - Rule: the same gift is the same CRM order number AND a date within 7 days (a setting, DECISIONS 395). A number alone is not enough.
 * - Rule: a donor of a matched order is that CRM donor, for all their other Salesforce gifts too.
 * - Rule: donors with the same name are only suggested. A person decides; names are never joined by themselves.
 * - Rule: without an order number, a gift that pairs with a CRM gift (same item, same unit price, within 3 days, same donor or same name) is held as probably the same gift. Each CRM gift pairs once (DECISIONS 388).
 * - Rule: a benefit takes the CRM item of the same name, or the one CRM item whose name starts with it. Items come from the whole CRM catalogue, feedback or not (DECISIONS 387).
 * - Rule: with a catalogue, an unmatched benefit waits for a person to choose. Without one it is a new item.
 */

import { USUAL } from "../04b-commitments/pay-rules.js";
import type { WorkOrder } from "../01c-crm-connector/work-orders.js";
import type { SfRecord } from "./files.js";

export type Existing = Pick<WorkOrder, "key" | "orderNo" | "paidDate" | "supporterId" | "supporterName" | "itemId" | "itemName" | "source" | "amount">;

export const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, " ").trim();
export const person = (s: string): string => norm(s).replace(/^(mr|mrs|ms|miss|dr|mx)\.? /, "");
export const slug = (s: string): string => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

// "123456 - Mr A Name" is the donor number and the name. Some countries carry letters first (US0001).
export function donorOf(text: string): { no: string; name: string } {
  const m = /^\s*([A-Z]{0,3}\d{3,8})\s*-\s*(.*)$/.exec(text);
  return m ? { no: m[1]!, name: m[2]!.trim() } : { no: "", name: text.trim() };
}

// dd/mm/yyyy to yyyy-mm-dd, "" when it is not a real day.
export function isoDay(text: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(text.trim());
  if (!m) return "";
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}

export const daysApart = (a: string, b: string): number => Math.abs(Date.parse(`${a.slice(0, 10)}T00:00:00Z`) - Date.parse(`${b.slice(0, 10)}T00:00:00Z`)) / 86400000;

// The CRM's own work orders by order number.
export function crmByOrder(existing: Existing[]): Map<string, Existing[]> {
  const out = new Map<string, Existing[]>();
  for (const w of existing) if (!w.source && w.orderNo) out.set(w.orderNo, [...(out.get(w.orderNo) ?? []), w]);
  return out;
}

export function sameGift(line: SfRecord, byOrder: Map<string, Existing[]>, days = USUAL.orderDays): Existing | undefined {
  const day = isoDay(line["Donation Date"] ?? "");
  return day === "" ? undefined : byOrder.get((line["Website Order Id"] ?? "").trim())?.find((w) => w.paidDate !== "" && daysApart(w.paidDate, day) <= days);
}

// Salesforce donor number to CRM donor, learnt from the orders both hold. A number that points at two CRM donors is left unlinked.
export function linkDonors(gifts: SfRecord[], byOrder: Map<string, Existing[]>, days = USUAL.orderDays): Map<string, { id: string; name: string }> {
  const seen = new Map<string, Map<string, string>>();
  for (const g of gifts) {
    const { no } = donorOf(g["Legacy Donor Name"] ?? "");
    const w = no === "" ? undefined : sameGift(g, byOrder, days);
    if (w && w.supporterId !== "") seen.set(no, new Map([...(seen.get(no) ?? []), [w.supporterId, w.supporterName]]));
  }
  return new Map([...seen].filter(([, ids]) => ids.size === 1).map(([no, ids]) => { const [id, name] = [...ids][0]!; return [no, { id, name }]; }));
}

export interface SameDonor { donorNo: string; name: string; crmId: string; crmName: string }

// Donors still unlinked whose name matches exactly one CRM donor.
export function likelySameDonors(donors: Map<string, string>, existing: Existing[], linked: Map<string, unknown>): SameDonor[] {
  const crm = new Map<string, Map<string, string>>();
  for (const w of existing) if (!w.source && w.supporterId !== "" && person(w.supporterName) !== "") crm.set(person(w.supporterName), new Map([...(crm.get(person(w.supporterName)) ?? []), [w.supporterId, w.supporterName]]));
  const out: SameDonor[] = [];
  for (const [donorNo, name] of donors) {
    const ids = linked.has(donorNo) || person(name) === "anonymous" ? undefined : crm.get(person(name));
    if (ids?.size === 1) { const [crmId, crmName] = [...ids][0]!; out.push({ donorNo, name, crmId, crmName }); }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export interface ItemChoice { id: string; name: string }

// Every item the CRM has: those with gifts first (they win a shared name), then the rest of the catalogue. A name two items share carries its code.
export function crmItems(existing: Existing[], catalogue: ItemChoice[] = []): ItemChoice[] {
  const byId = new Map<string, ItemChoice>();
  for (const w of existing) if (!w.source && w.itemId !== "") byId.set(w.itemId, { id: w.itemId, name: w.itemName });
  for (const c of catalogue) if (!byId.has(c.id)) byId.set(c.id, c);
  return [...byId.values()];
}

export const itemLabel = (item: ItemChoice, all: ItemChoice[]): string => (all.filter((x) => norm(x.name) === norm(item.name)).length > 1 ? `${item.name} (${item.id})` : item.name);

export function suggestItem(benefit: string, items: ItemChoice[]): ItemChoice | undefined {
  const exact = items.find((i) => norm(i.name) === norm(benefit)); // the first of two with one name is the one with gifts
  if (exact) return exact;
  const starting = items.filter((i) => norm(i.name).startsWith(`${norm(benefit)} `));
  return starting.length === 1 ? starting[0] : undefined;
}

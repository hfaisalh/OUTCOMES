/**
 * funders.ts
 *
 * What it does: the funders and their price lists (DECISIONS 414). One catalogue per funder holds what MWF offers that funder and at what price; a proposal picks its items from it.
 * Who calls it: actions.ts, and the tests. Depends on: types.ts. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: one catalogue per funder, in the funder's own currency. Prices are never converted from another currency.
 * - Rule: a catalogue item is a master item (its id), so the item keeps its workflow, cause and SDG. The price is the funder's, not the public one.
 * - Rule: changing a catalogue price never changes a proposal: a proposal copies the price when the line is added (proposals.ts).
 * - Rule: a payment may come from another name (a finance office, a director). Those names are the funder's contacts, so the payment is still known as the funder's.
 */

import type { CatalogueItem, Done, Funder, Proposals } from "./types.js";

const clean = (s: unknown, max = 120): string => String(s ?? "").trim().slice(0, max);
const money = (n: unknown): number => Math.round(Number(n) * 100) / 100;
export const CURRENCY = /^[A-Z]{3}$/;

// --- Add and edit ---
export function addFunder(ps: Proposals, input: { name: unknown; currency: unknown }): Done<{ proposals: Proposals; id: string }> {
  const name = clean(input.name), currency = clean(input.currency, 3).toUpperCase();
  if (name === "") return { error: "Give the funder a name." };
  if (!CURRENCY.test(currency)) return { error: "Choose the funder's currency, as a three letter code such as GBP." };
  if (ps.funders.some((f) => f.name.toLowerCase() === name.toLowerCase())) return { error: `There is already a funder called ${name}.` };
  const n = ps.funderCounter + 1, id = `FND-${String(n).padStart(4, "0")}`;
  return { value: { proposals: { ...ps, funderCounter: n, funders: [...ps.funders, { id, name, currency, catalogue: [], contacts: [] }] }, id } };
}

// Rule: the currency is fixed once a proposal uses the funder, so prices already agreed keep their meaning.
export function editFunder(ps: Proposals, id: string, input: { name: unknown; currency: unknown; contacts: unknown; crmCatalogueId?: unknown }): Done<Proposals> {
  const f = ps.funders.find((x) => x.id === id);
  if (!f) return { error: "That funder was not found." };
  const name = clean(input.name), currency = clean(input.currency, 3).toUpperCase();
  if (name === "") return { error: "Give the funder a name." };
  if (!CURRENCY.test(currency)) return { error: "Choose the funder's currency, as a three letter code such as GBP." };
  if (currency !== f.currency && ps.records.some((p) => p.funderId === id)) return { error: "The currency cannot change once a proposal uses this funder." };
  const contacts = [...new Set((Array.isArray(input.contacts) ? input.contacts : String(input.contacts ?? "").split(/\n|,/)).map((c) => clean(c)).filter((c) => c !== ""))].slice(0, 50);
  // Rule (DECISIONS 505): a CRM price list belongs to one funder, so two funders can never claim the same gift. Left out of the request, it stays as it was.
  const list = input.crmCatalogueId === undefined ? (f.crmCatalogueId ?? "") : clean(input.crmCatalogueId, 40);
  if (list !== "" && ps.funders.some((x) => x.id !== id && (x.crmCatalogueId ?? "") === list)) return { error: "Another funder already has that CRM price list." };
  const { crmCatalogueId: _was, ...rest } = f;
  return { value: { ...ps, funders: ps.funders.map((x) => (x.id === id ? { ...rest, name, currency, contacts, ...(list !== "" ? { crmCatalogueId: list } : {}) } : x)) } };
}

// --- The catalogue ---
// Adds an item or changes its price. The item must be a master item, named as OUTCOMES knows it.
export function setCatalogueItem(ps: Proposals, funderId: string, item: { itemId: unknown; itemName: unknown; price: unknown }): Done<Proposals> {
  const f = ps.funders.find((x) => x.id === funderId);
  if (!f) return { error: "That funder was not found." };
  const itemId = clean(item.itemId), itemName = clean(item.itemName), price = money(item.price);
  if (itemId === "") return { error: "Choose the item." };
  if (!(price > 0)) return { error: "Give a price above zero." };
  const next: CatalogueItem = { itemId, itemName: itemName || itemId, price };
  const has = f.catalogue.some((c) => c.itemId === itemId);
  const catalogue = has ? f.catalogue.map((c) => (c.itemId === itemId ? next : c)) : [...f.catalogue, next];
  return { value: { ...ps, funders: ps.funders.map((x) => (x.id === funderId ? { ...x, catalogue } : x)) } };
}

export function removeCatalogueItem(ps: Proposals, funderId: string, itemId: string): Done<Proposals> {
  const f = ps.funders.find((x) => x.id === funderId);
  if (!f || !f.catalogue.some((c) => c.itemId === itemId)) return { error: "That item is not in the funder's catalogue." };
  return { value: { ...ps, funders: ps.funders.map((x) => (x.id === funderId ? { ...x, catalogue: x.catalogue.filter((c) => c.itemId !== itemId) } : x)) } };
}

// --- Who paid ---
// Rule: a payer's name is matched to a funder by the funder's own name or one of its contacts, ignoring case. "" when none matches.
export function funderOfPayer(funders: Funder[], payer: string): string {
  const p = payer.trim().toLowerCase();
  if (p === "") return "";
  return funders.find((f) => f.name.toLowerCase() === p || f.contacts.some((c) => c.toLowerCase() === p))?.id ?? "";
}

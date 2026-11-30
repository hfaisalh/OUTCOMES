/**
 * chosen-benefit.ts
 *
 * What it does: gives one gift a benefit by hand (DECISIONS 384), for a gift whose CRM item cannot say what is owed, such as "where most needed". It applies to that gift only, or its whole recurring plan.
 * Who calls it: the server action (modules/00-platform/outcomes/gift-benefit.ts), the demo, the gift window and the pick-up. Depends on: the work order type only. Pure: no database, no screen (CLAUDE.md rule 4).
 * Data flow: the work orders and the choice in; changed copies out.
 *
 * Rules:
 * - Rule: only a gift that has no workflow, is a custom amount, or was already given a benefit this way can be chosen for. An ordinary gift keeps its item.
 * - Rule: the choice is among benefits that already flow: items with at least one gift in a workflow.
 * - Rule: the CRM's own item is kept (crmItem) and can be put back. Later payments of the same plan take the same benefit.
 */

import type { WorkOrder } from "../01c-crm-connector/work-orders.js";

export interface BenefitChoice { itemId: string; itemName: string; frameworkId: string; categoryId: string }

const own = (w: WorkOrder): boolean => w.status === "unrouted" || w.status === "ready";

// The payments the choice covers: the whole recurring plan, or the one payment. `key` is any payment of the gift.
export function giftOf(orders: WorkOrder[], key: string): WorkOrder[] {
  const w = orders.find((x) => x.key === key);
  return !w ? [] : orders.filter((x) => x.status !== "excluded" && (w.subscriptionId !== "" ? x.subscriptionId === w.subscriptionId : x.key === w.key));
}

export const canChoose = (gift: WorkOrder[]): boolean => gift.length > 0 && gift.every(own) && gift.some((w) => w.status === "unrouted" || w.customAmount === true || w.crmItem !== undefined);

// The benefits there are to choose from, by name.
export function benefitChoices(orders: WorkOrder[]): BenefitChoice[] {
  const out = new Map<string, BenefitChoice>();
  for (const w of orders) if ((w.frameworkId ?? "") !== "" && w.customAmount !== true && w.crmItem === undefined && w.status !== "excluded" && !out.has(w.itemId)) out.set(w.itemId, { itemId: w.itemId, itemName: w.itemName, frameworkId: w.frameworkId as string, categoryId: w.categoryId });
  return [...out.values()].sort((a, b) => a.itemName.localeCompare(b.itemName));
}

export function chooseBenefit(orders: WorkOrder[], key: string, itemId: string, units: number): { changed: WorkOrder[] } | { error: string } {
  const gift = giftOf(orders, key);
  if (!canChoose(gift)) return { error: "This gift keeps its own item: a benefit is chosen only for a gift with no workflow or a custom amount." };
  const choice = benefitChoices(orders).find((c) => c.itemId === itemId);
  if (!choice) return { error: "Choose a benefit from the list." };
  if (!Number.isInteger(units) || units < 1 || units > 20) return { error: "Units are a whole number from 1 to 20." };
  return { changed: gift.map((w) => { const { partsManual: _m, partsByPerson: _b, ...rest } = w; return { ...rest, crmItem: w.crmItem ?? { id: w.itemId, name: w.itemName }, itemId: choice.itemId, itemName: choice.itemName, frameworkId: choice.frameworkId, categoryId: choice.categoryId, partsFixed: units, status: "ready" as const }; }) };
}

// Puts the CRM's item back. It then routes as any gift of that item would.
export function clearBenefit(orders: WorkOrder[], key: string, routeOf: (itemId: string) => { frameworkId: string; categoryId: string }): { changed: WorkOrder[] } | { error: string } {
  const gift = giftOf(orders, key).filter((w) => w.crmItem !== undefined);
  if (gift.length === 0 || !gift.every(own)) return { error: "This gift has no chosen benefit to take back." };
  return { changed: gift.map((w) => { const { crmItem, partsFixed: _p, frameworkId: _f, ...rest } = w; const r = routeOf(crmItem!.id); return { ...rest, itemId: crmItem!.id, itemName: crmItem!.name, categoryId: r.categoryId, ...(r.frameworkId !== "" ? { frameworkId: r.frameworkId } : {}), status: r.categoryId !== "" ? ("ready" as const) : ("unrouted" as const) }; }) };
}

// Later imports carry the CRM's item. A gift given a benefit is read as that benefit, so it is not reported as moved.
export function keepChosen<T extends { lineId: string; subscriptionId: string; itemId: string; itemName: string }>(lines: T[], saved: WorkOrder[]): T[] {
  const chosen = saved.filter((w) => w.crmItem !== undefined);
  if (chosen.length === 0) return lines;
  return lines.map((l) => {
    const w = chosen.find((c) => (l.subscriptionId !== "" ? c.subscriptionId === l.subscriptionId : c.lineId === l.lineId) && c.crmItem!.id === l.itemId);
    return w ? { ...l, itemId: w.itemId, itemName: w.itemName } : l;
  });
}

// A new payment of a plan with a chosen benefit takes the same one. Returns only what changed.
export function fillChosen(orders: WorkOrder[]): WorkOrder[] {
  const byPlan = new Map(orders.filter((w) => w.crmItem !== undefined && w.subscriptionId !== "").map((w) => [w.subscriptionId, w]));
  return orders.flatMap((w) => {
    const from = byPlan.get(w.subscriptionId);
    if (!from || w.crmItem !== undefined || w.status === "excluded" || w.itemId !== from.itemId) return [];
    return [{ ...w, crmItem: from.crmItem!, ...(from.partsFixed !== undefined ? { partsFixed: from.partsFixed } : {}), ...(from.frameworkId ? { frameworkId: from.frameworkId } : {}), categoryId: from.categoryId, status: "ready" as const }];
  });
}

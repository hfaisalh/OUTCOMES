/**
 * dashboard-view.ts
 *
 * What it does: what a person who may only see dashboards is sent (DECISIONS 379): the same records the figures are counted from, with everything that identifies a donor, a beneficiary or a member of staff taken out.
 * Who calls it: the server's reads (handlers.ts for work orders and the setup, outcomes-handler.ts) when the account has the dashboard permission and not the one to view work orders. Depends on: nothing that does work: types only. Pure (CLAUDE.md rule 4).
 * Data flow: the full records in; trimmed copies out. Nothing saved is changed.
 *
 * Rules:
 * - Rule (privacy): no donor name, donor ID, tribute or order reference. A donor ID becomes d1, d2 and so on, so gifts of one donor still count together.
 * - Rule (privacy): no beneficiary name, ID number, guardian or notes. "yes" stands for a detail that is there, so "needs details" still counts. A date of birth keeps only its month.
 * - Rule: no free text a person typed (notes, reasons, messages) and no names of who did what. Only the listed parts of the outcomes reply are sent, so a new part is never sent by accident.
 */

import type { ReviewItem, WorkOrder } from "../01c-crm-connector/work-orders.js";

type Row = Record<string, unknown>;
const without = (o: Row, keys: string[]): Row => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const list = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);
const blank = (o: Row, keys: string[]): Row => ({ ...o, ...Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, ""])) });

export function dashboardWorkOrders(orders: WorkOrder[]): WorkOrder[] {
  const ids = new Map<string, string>();
  const alias = (id: string): string => (id === "" ? "" : (ids.get(id) ?? ids.set(id, `d${ids.size + 1}`).get(id)!));
  return orders.map((w) => ({ ...(without(w as unknown as Row, ["credits", "tribute", "exclusion", "looked", "partsManual"]) as unknown as WorkOrder), supporterId: alias(w.supporterId), supporterName: "", group: "", transactionRef: "", intention: "" }));
}

export const dashboardReview = (review: ReviewItem[]): ReviewItem[] => review.map((r) => ({ key: r.key, reason: r.reason, message: "" }));

// The parts of the outcomes reply the Dashboard counts from. Everything else is left out.
const KEPT = ["giftProjects", "enrolments", "assignments", "locations", "priorityGifts", "allocationSteps", "itemUnits", "itemTimelines", "itemIcons", "itemKinds", "kindFeatures", "outcomeTypes", "partnerTypes", "features", "behind", "graceDays", "payRules", "renewalDays", "idCounters", "autoRules"];
const PARTNER_PRIVATE = ["contacts", "notes", "documents", "custom", "reportVia", "reportContact", "safeguardingLead", "safeguardingContact", "registrationNumber", "legalStatus", "fundingMethod", "fundingNote", "ddReference", "capacityNote", "benefitTerms"];

export function dashboardOutcomes(body: Row): Row {
  const out: Row = Object.fromEntries(KEPT.filter((k) => k in body).map((k) => [k, body[k]]));
  // The page reads these lists whoever asks, so they are sent empty, never missing.
  for (const k of ["outcomes", "outcomeAllocations", "nodes", "releases", "releaseHolds", "releaseLog", "partnerFields"]) out[k] = [];
  // Rates are left out; the capacity typed for each benefit stays, since the figures use it.
  out["projects"] = list(body["projects"]).map((p) => ({ ...without(p, PARTNER_PRIVATE), ...(p["benefitTerms"] ? { benefitTerms: Object.fromEntries(Object.entries(p["benefitTerms"] as Record<string, Row>).map(([id, t]) => [id, "capacity" in t ? { capacity: t["capacity"] } : {}])) } : {}) }));
  const people = body["beneficiaries"] as { records?: Row[]; counters?: unknown } | undefined;
  out["beneficiaries"] = { counters: people?.counters ?? {}, records: list(people?.records).map((b) => ({ ...blank(b, ["name", "notes", "placeOfBirth", "fatherStatus", "motherStatus", "gender", "guardianRelation", "eligibilityNote", "priorityNote", "partnerRef"]), guardian: b["guardian"] ? "yes" : "", idNumber: b["idNumber"] ? "yes" : "", dob: typeof b["dob"] === "string" && b["dob"] !== "" ? `${(b["dob"] as string).slice(0, 7)}-01` : "" })) };
  const records = (key: string, tidy: (r: Row) => Row): Row => ({ ...((body[key] as Row | undefined) ?? {}), records: list((body[key] as Row | undefined)?.["records"]).map(tidy) });
  out["confirmations"] = records("confirmations", (r) => blank(r, ["by", "reason"]));
  out["progress"] = records("progress", (r) => blank(r, ["by", "reason"]));
  out["partnerCosts"] = list(body["partnerCosts"]).map((r) => blank(r, ["by", "note"])); // sent as a plain list
  const allocations = (body["allocations"] as Row | undefined) ?? {};
  out["allocations"] = { ...allocations, records: list(allocations["records"]), stock: list(allocations["stock"]).map((s) => blank(s, ["name"])) };
  return out;
}

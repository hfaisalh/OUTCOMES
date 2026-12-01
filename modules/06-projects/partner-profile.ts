/**
 * partner-profile.ts
 *
 * What it does: a partner's profile: saving it, whether it can take work, its capacity and the sample profile.
 * Who calls it: the rest of the app, through projects.ts, which offers everything here.
 * Depends on: the files it imports. Pure functions: no database, no screen.
 */

import { DUE_DILIGENCE, FUNDING_METHODS, PARTNER_STATUSES, clean, same, uniqueId } from "./model.js";
import type { BenefitTerms, Changed, DueDiligenceStatus, FundingMethod, PartnerContact, PartnerStatus, Project } from "./model.js";
import type { ProjectState } from "./requests.js";

// ---- The partner's profile (DECISIONS 69) ----

export const text = (v: unknown, max: number): string => (typeof v === "string" ? clean(v).slice(0, max) : "");
const dateOrEmpty = (v: unknown): string | undefined => { const t = text(v, 10); return t === "" || /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined; };

/**
 * Rule (DECISIONS 69): only active partners take gifts, and a partner may be made active only while its due diligence is approved and, if a
 * review date is set, that date has not passed. A partner whose approval lapses stops receiving new gifts, and what it already holds is kept.
 */
export const isActivePartner = (p: Project, today: string): boolean => p.status === "active" && p.ddStatus === "approved" && (!p.ddReview || today === "" || p.ddReview >= today);

// Rule: a gift's item is offered to a partner only when the partner delivers it. A partner with no items listed delivers anything. Outcomes with no partner (made before partners existed) are always open.
export function partnerAccepts(projects: Project[], projectId: string | undefined, itemId: string, today: string): boolean {
  if (projectId === undefined) return true;
  const p = projects.find((x) => x.id === projectId);
  if (!p) return true;
  return isActivePartner(p, today) && ((p.itemIds ?? []).length === 0 || (p.itemIds ?? []).includes(itemId));
}

/**
 * An invented partner to try the system with (Faisal, 23/11/2026): an active, approved orphan care institute with made-up contacts, active for up to two of the given items with its own capacity
 * and cost per unit. It is returned as the profile a person would type, so it is saved by the usual `save-partner` rule. Nothing about it is real, and the notes say so.
 */
export const SAMPLE_PARTNER_REFERENCE = "SAMPLE-001";
export function samplePartnerProfile(items: { id: string; name: string }[], today: string): Record<string, unknown> {
  const year = Number(today.slice(0, 4)) || 2026;
  const picked = [...items].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 2);
  const terms = Object.fromEntries(picked.map((i, n) => [i.id, { capacity: String(n === 0 ? 20 : 10), costPerUnit: String(n === 0 ? 120 : 950) }]));
  return {
    name: "Sample Orphan Care Trust", officialName: "Sample Orphan Care Trust (invented)", type: "Institute", status: "active", reference: SAMPLE_PARTNER_REFERENCE,
    established: "2012-04-01", partnershipStart: `${year - 1}-01-15`, countries: "Examplestan", regions: "North District",
    contacts: [
      { name: "Sample Director", position: "Director", phone: "+000 000 0000", mobile: "+000 000 0001", email: "director@example.org", handles: "Agreements and approvals" },
      { name: "Sample Coordinator", position: "Programme coordinator", phone: "", mobile: "+000 000 0002", email: "updates@example.org", handles: "Updates and batches" },
    ],
    itemIds: picked.map((i) => i.id), terms, capacity: "40", capacityNote: "Invented partner for trying the system",
    reportVia: "Email", reportContact: "Sample Coordinator", language: "English",
    registrationNumber: "SAMPLE-REG-0001", legalStatus: "Registered charity (invented)", sectors: "Education, Child care", fundingMethod: "banking", fundingNote: "Invented",
    safeguardingLead: "Sample Safeguarding Lead", safeguardingContact: "safeguarding@example.org",
    documents: [{ title: "Registration certificate", url: "https://example.org/sample/registration" }, { title: "Safeguarding policy", url: "https://example.org/sample/safeguarding" }, { title: "Partner MOU", url: "https://example.org/sample/mou" }],
    ddReference: "DD-SAMPLE-001", ddStatus: "approved", ddReview: `${year + 1}-12-31`,
    notes: "An invented sample partner. Nothing about it is real. Remove it when real partners are added.",
  };
}

// Rule (DECISIONS 149): the capacity a partner has for an item is the one set for that item, else its overall capacity, else none is set (undefined).
export const capacityFor = (p: Project, itemId: string): number | undefined => p.benefitTerms?.[itemId]?.capacity ?? p.capacity;

/**
 * Rule (DECISIONS 149): the partners an item can be assigned to, for the Assignment decision. A partner must be active with its due diligence approved and in date, and must deliver the item
 * (a partner with no items listed delivers any). A partner whose capacity for the item is set to 0 is left out. Returned in the order given.
 */
export const eligiblePartners = (projects: Project[], itemId: string, today: string): Project[] =>
  projects.filter((p) => partnerAccepts([p], p.id, itemId, today) && capacityFor(p, itemId) !== 0);

/**
 * Rule: create a partner, or update one when an id is given. Only the name and the type are required. A new type is added to the organisation's
 * list. A partner cannot be made active unless its due diligence is approved and in date. Extra fields are kept only if the organisation has defined them.
 * A new partner may copy the levels and beneficiary types of another, so a structure is not built twice.
 */
export function savePartner(s: ProjectState, raw: Record<string, unknown>, id: string, copyFrom: string, today: string): Changed<ProjectState> {
  const name = text(raw["name"], 100);
  const type = text(raw["type"], 60);
  if (name === "") return { value: s, error: "Give the partner a name." };
  if (type === "") return { value: s, error: "Choose a type, or add a new one." };
  const existing = id !== "" ? s.projects.find((p) => p.id === id) : undefined;
  if (id !== "" && !existing) return { value: s, error: "That partner was not found." };
  if (s.projects.some((p) => p.id !== id && same(p.name, name))) return { value: s, error: `There is already a partner called "${name}".` };
  const status = (PARTNER_STATUSES.find((x) => x.id === raw["status"])?.id ?? existing?.status ?? "pending") as PartnerStatus;
  const ddStatus = (DUE_DILIGENCE.find((x) => x.id === raw["ddStatus"])?.id ?? "none") as DueDiligenceStatus;
  const ddReview = dateOrEmpty(raw["ddReview"]);
  const established = dateOrEmpty(raw["established"]);
  const partnershipStart = dateOrEmpty(raw["partnershipStart"]);
  if (ddReview === undefined || established === undefined || partnershipStart === undefined) return { value: s, error: "A date must be written as year, month, day, for example 2026-03-31." };
  const fundingMethod = (FUNDING_METHODS.find((m) => m.id === raw["fundingMethod"])?.id ?? "") as FundingMethod | "";
  const capText = text(raw["capacity"], 10);
  const cap = capText === "" ? undefined : Number(capText);
  if (cap !== undefined && (!Number.isInteger(cap) || cap < 0 || cap > 100000)) return { value: s, error: "Capacity is a whole number of jobs, or leave it empty." };
  const batchText = text(raw["batchSize"], 6);
  const batchSize = batchText === "" ? undefined : Number(batchText);
  if (batchSize !== undefined && (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000)) return { value: s, error: "Batch size is a whole number of work orders, 1 or more, or leave it empty for 10." };
  const draft: Project = { ...(existing ?? { id: uniqueId(name, new Set(s.projects.map((p) => p.id))), aliases: [], levels: [], types: [] }), name, type, status, ddStatus, ...(ddReview !== "" ? { ddReview } : {}) };
  if (status === "active" && !isActivePartner({ ...draft, status: "active" }, today)) return { value: s, error: ddStatus !== "approved" ? "A partner can only be made active once its due diligence is approved." : "The due diligence approval is past its review date. Update the review date first." };
  const contacts = (Array.isArray(raw["contacts"]) ? raw["contacts"] : []).slice(0, 20).map((c): PartnerContact => { const x = (c ?? {}) as Record<string, unknown>; return { name: text(x["name"], 100), position: text(x["position"], 100), phone: text(x["phone"], 40), mobile: text(x["mobile"], 40), email: text(x["email"], 120), handles: text(x["handles"], 100) }; }).filter((c) => Object.values(c).some((v) => v !== ""));
  const documents = (Array.isArray(raw["documents"]) ? raw["documents"] : []).slice(0, 30).map((d) => { const x = (d ?? {}) as Record<string, unknown>; return { title: text(x["title"], 100), url: text(x["url"], 300) }; }).filter((d) => d.title !== "" || d.url !== "");
  const itemIds = [...new Set((Array.isArray(raw["itemIds"]) ? raw["itemIds"] : []).filter((x): x is string => typeof x === "string" && x !== "").map((x) => x.slice(0, 100)))].slice(0, 1000);
  // Terms are kept only for the items the partner delivers: a capacity (a whole number, 0 to 100000) and a cost per unit (a number, 0 or more), each optional.
  const termsIn = (raw["terms"] ?? {}) as Record<string, unknown>;
  const benefitTerms: Record<string, BenefitTerms> = {};
  for (const itemId of itemIds) {
    const t = (termsIn[itemId] ?? {}) as Record<string, unknown>;
    const capT = text(t["capacity"], 10), costT = text(t["costPerUnit"], 12);
    const c = capT === "" ? undefined : Number(capT), k = costT === "" ? undefined : Number(costT);
    if (c !== undefined && (!Number.isInteger(c) || c < 0 || c > 100000)) return { value: s, error: "The capacity for an item is a whole number, or leave it empty." };
    if (k !== undefined && (!Number.isFinite(k) || k < 0 || k > 100000000)) return { value: s, error: "The cost per unit is a number, or leave it empty." };
    const currency = text(t["currency"], 10).toUpperCase();
    if (currency !== "" && !/^[A-Z]{3}$/.test(currency)) return { value: s, error: "The currency for an item is 3 letters, for example GBP or PKR." };
    const note = text(t["note"], 200);
    const inclusive = t["inclusive"] === false || t["inclusive"] === "false" ? false : undefined; // all inclusive is the usual case, so only "not inclusive" is kept
    if (c !== undefined || k !== undefined) benefitTerms[itemId] = { ...(c !== undefined ? { capacity: c } : {}), ...(k !== undefined ? { costPerUnit: k } : {}), ...(k !== undefined && currency !== "" ? { currency } : {}), ...(k !== undefined && inclusive === false ? { inclusive: false } : {}), ...(note !== "" ? { note } : {}) };
  }
  const customIn = (raw["custom"] ?? {}) as Record<string, unknown>;
  const custom = Object.fromEntries(s.partnerFields.map((f) => [f, text(customIn[f], 300)]).filter(([, v]) => v !== ""));
  const optional = { officialName: text(raw["officialName"], 150), reference: text(raw["reference"], 60), parent: text(raw["parent"], 150), established, partnershipStart, countries: text(raw["countries"], 200), regions: text(raw["regions"], 300), capacityNote: text(raw["capacityNote"], 200), registrationNumber: text(raw["registrationNumber"], 60), legalStatus: text(raw["legalStatus"], 80), sectors: text(raw["sectors"], 200), fundingNote: text(raw["fundingNote"], 200), safeguardingLead: text(raw["safeguardingLead"], 100), safeguardingContact: text(raw["safeguardingContact"], 150), reportVia: text(raw["reportVia"], 100), reportContact: text(raw["reportContact"], 150), language: text(raw["language"], 60), media: text(raw["media"], 400), ddReference: text(raw["ddReference"], 100), notes: text(raw["notes"], 1000) };
  const { officialName: _o, reference: _r, parent: _pa, established: _e, partnershipStart: _ps, countries: _c, regions: _re, capacityNote: _cn, registrationNumber: _rn, legalStatus: _ls, sectors: _se, fundingNote: _fn, safeguardingLead: _sl, safeguardingContact: _sc, fundingMethod: _fm, reportVia: _rv, reportContact: _rc, language: _l, media: _m, ddReference: _dr, notes: _n, capacity: _cap, batchSize: _bs, contacts: _ct, documents: _d, itemIds: _i, benefitTerms: _bt, custom: _cu, ...base } = draft;
  const saved: Project = { ...base, ...Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== "")), ...(cap !== undefined ? { capacity: cap } : {}), ...(batchSize !== undefined ? { batchSize } : {}), ...(fundingMethod !== "" ? { fundingMethod } : {}), ...(contacts.length ? { contacts } : {}), ...(documents.length ? { documents } : {}), ...(itemIds.length ? { itemIds } : {}), ...(Object.keys(benefitTerms).length ? { benefitTerms } : {}), ...(Object.keys(custom).length ? { custom } : {}) };
  // A new partner may start with the levels and types of another.
  const source = existing ? undefined : s.projects.find((p) => p.id === copyFrom);
  const withStructure: Project = source ? { ...saved, levels: source.levels.map((l) => ({ ...l })), types: source.types.map((t) => ({ ...t })) } : saved;
  return { value: { ...s, projects: existing ? s.projects.map((p) => (p.id === id ? withStructure : p)) : [...s.projects, withStructure], partnerTypes: s.partnerTypes.some((t) => same(t, type)) ? s.partnerTypes : [...s.partnerTypes, type] } };
}

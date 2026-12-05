/**
 * profile.ts
 *
 * What it does: the standing profile of an organisation (DECISIONS 515): its identity, people, contacts, finance, documents, policies, declarations and its own governance assessment. It is filled once, confirmed as current by a person, and then valid for twelve months, so it can be sent wherever it is called for instead of being typed again.
 * Who calls it: actions.ts (the requests gov-profile-save, gov-profile-confirm), calls.ts (a call names the issuer and its contacts from here) and the screens. Depends on: forms.ts, templates.ts, assessment.ts. Pure.
 * Data flow: the profile and what was typed in; the new profile, how complete it is, whether it is current, and the contacts by purpose out.
 *
 * Rules:
 * - Rule: any change after it was confirmed takes the confirmation away, so "current" always means "as it reads now".
 * - Rule: a profile can be confirmed only when every required field is filled.
 * - Rule: it stays current for 12 months from the day it was confirmed, and is "due soon" in its last 60 days.
 * - Rule (DECISIONS 516): the profile gives two packs. The public pack is cut to the fields marked tier 1; the full pack is everything. No identity document is in either.
 * - Rule: something that runs out (accounts, insurance, a permission) is flagged from its own date, whatever the profile's standing.
 */

import { assess, type Assessed } from "./assessment.js";
import { addDaysTo, addMonthsTo, cleanForm, filledShare, forTier, missingOf, type FormData, type Row, type Template, type Tier } from "./forms.js";
import { DECLARATIONS, DOCUMENTS, POLICIES, PROFILE } from "./templates.js";
import type { Profile, Stamp } from "./types.js";

export const VALID_MONTHS = 12;
export const DUE_SOON_DAYS = 60;

// --- Saving and confirming ---
export function saveProfile(p: Profile, sent: unknown, who: Stamp): { value: Profile } | { error: string } {
  const r = cleanForm(PROFILE, p.form, sent);
  if ("error" in r) return r;
  const stray = linksOutside(r.value);
  if (stray.length > 0) return { error: `${stray.length === 1 ? "A link is" : `${stray.length} links are`} not in your document store (${r.value.values["docStore"]}): ${stray.slice(0, 3).join("; ")}. Move the file there, or change the store's address.` };
  const { confirmed: _was, ...rest } = p;
  return { value: { ...rest, form: r.value, changed: who } };
}
export function confirmProfile(p: Profile, who: Stamp): { value: Profile } | { error: string } {
  const missing = missingOf(PROFILE, p.form);
  if (missing.length > 0) return { error: `Not complete yet. Still needed: ${missing.slice(0, 6).join("; ")}${missing.length > 6 ? `, and ${missing.length - 6} more` : ""}.` };
  return { value: { ...p, confirmed: who } };
}

// --- Links, and the one place they may point to ---
// Rule (DECISIONS 518): where a document store is named, every link to a document or a policy must start with its address, so a link to a personal folder or another site is not saved by mistake.
export function linksOutside(form: FormData): string[] {
  const store = form.values["docStore"] ?? "";
  if (store === "") return [];
  return [...DOCUMENTS.map((d) => ({ id: `doc.${d.id}.link`, label: d.label })), ...POLICIES.map((d) => ({ id: `pol.${d.id}.link`, label: d.label }))].filter((x) => { const v = form.values[x.id] ?? ""; return v !== "" && !v.startsWith(store) && (form.values[x.id.replace(/\.link$/, ".file")] ?? "") === ""; }).map((x) => x.label); // a file OUTCOMES filed itself is in the store by definition
}
// How many held documents and policies have a link to their original.
export function linkedShare(form: FormData): { linked: number; held: number } {
  const all = [...DOCUMENTS.map((d) => `doc.${d.id}`), ...POLICIES.map((d) => `pol.${d.id}`)].filter((id) => form.values[id] === "yes");
  return { linked: all.filter((id) => (form.values[`${id}.link`] ?? "") !== "").length, held: all.length };
}

// --- A document or policy that OUTCOMES filed in the store (DECISIONS 521) ---
// The line a field belongs to: "doc.registration" or "pol.finance", with its label. Unknown: undefined.
export function heldLine(field: unknown): { field: string; label: string; section: "Documents" | "Policies" | "Identity (restricted)" } | undefined {
  if (typeof field !== "string") return undefined;
  const [prefix, id] = field.split(".");
  const item = (prefix === "doc" ? DOCUMENTS : prefix === "pol" ? POLICIES : []).find((x) => x.id === id);
  // Rule (DECISIONS 520): identity documents go to their own restricted folder.
  return item && field === `${prefix}.${id}` ? { field, label: item.label.replace(/\s*\(held by you.*\)$/, ""), section: field === "doc.ids" ? "Identity (restricted)" : prefix === "doc" ? "Documents" : "Policies" } : undefined;
}
export const versionOf = (p: Profile, field: string): number => Math.max(0, Math.round(Number(p.form.values[`${field}.ver`] ?? "0")) || 0);
/** The profile after a file was filed for one line: held, its link, its ID and its version. The profile is no longer confirmed, as after any change. */
export function fileHeld(p: Profile, field: string, filed: { id: string; link: string }, who: Stamp): Profile {
  const { confirmed: _was, ...rest } = p;
  return { ...rest, changed: who, form: { ...p.form, values: { ...p.form.values, [field]: "yes", [`${field}.link`]: filed.link, [`${field}.file`]: filed.id, [`${field}.ver`]: String(versionOf(p, field) + 1) } } };
}

// --- Standing ---
export type Standing = "empty" | "draft" | "current" | "due" | "lapsed";
export const STANDING_WORDS: Record<Standing, string> = { empty: "Not started", draft: "Not confirmed", current: "Current", due: "Due for renewal", lapsed: "Lapsed" };
export const validUntil = (p: Profile): string => (p.confirmed ? addMonthsTo(p.confirmed.at, VALID_MONTHS) : "");
export function standingOf(p: Profile, today: string): Standing {
  if (!p.confirmed) return Object.keys(p.form.values).length === 0 ? "empty" : "draft";
  const until = validUntil(p);
  return today > until ? "lapsed" : addDaysTo(today, DUE_SOON_DAYS) >= until ? "due" : "current";
}

// --- What has run out, or is about to ---
export interface Expiry { label: string; until: string; lapsed: boolean }
export function expiriesOf(form: FormData, today: string): Expiry[] {
  const soon = addDaysTo(today, DUE_SOON_DAYS);
  return DOCUMENTS.filter((d) => d.expires && form.values[`doc.${d.id}`] === "yes").map((d) => ({ label: d.label, until: form.values[`doc.${d.id}.until`] ?? "" }))
    .filter((x) => x.until !== "" && x.until <= soon).map((x) => ({ ...x, lapsed: x.until < today }));
}

// --- Declarations that need a second look ---
export const concernsOf = (form: FormData): string[] => DECLARATIONS.filter((d) => { const a = form.values[`dec.${d.id}`]; return a !== undefined && a !== d.good; }).map((d) => d.text);

// --- A summary for the screens ---
export interface ProfileSummary { standing: Standing; until: string; filled: number; missing: string[]; held: { documents: number; policies: number; ofDocuments: number; ofPolicies: number }; expiries: Expiry[]; concerns: string[]; assessed: Assessed }
export function profileSummary(p: Profile, today: string): ProfileSummary {
  const count = (prefix: string, list: readonly { id: string }[]): number => list.filter((x) => p.form.values[`${prefix}.${x.id}`] === "yes").length;
  return {
    standing: standingOf(p, today), until: validUntil(p), filled: filledShare(PROFILE, p.form), missing: missingOf(PROFILE, p.form),
    held: { documents: count("doc", DOCUMENTS), policies: count("pol", POLICIES), ofDocuments: DOCUMENTS.length, ofPolicies: POLICIES.length },
    expiries: expiriesOf(p.form, today), concerns: concernsOf(p.form), assessed: assess(p.answers),
  };
}

// --- Packs: what leaves, by tier (DECISIONS 516) ---
// Rule: the public pack (tier 1) goes with a proposal. The full pack (tier 2) goes only after an MoU is signed. Identity documents (tier 3) are in neither: they are asked for one at a time, with a reason.
export const PACK_WORDS: Record<Tier, { name: string; when: string }> = {
  1: { name: "Public pack", when: "Sent with a proposal, before anything is agreed. It holds only what anyone could look up or what you choose to publish." },
  2: { name: "Full pack", when: "Sent only after an MoU is signed, under its confidentiality terms. It adds trustees' details for screening, funders and banking route." },
};
export const PACK_STATEMENT = "This information is given in confidence, for the purpose of assessing a partnership, and is not to be shared outside the receiving organisation without written permission. Approval of a partnership is not a commitment to fund. A decision not to proceed now does not rule out working together later.";
export const packTemplate = (tier: Tier): Template => forTier(PROFILE, tier);
// How many fields a pack holds that the profile has filled, of how many it could hold.
export function packFill(p: Profile, tier: Tier): { filled: number; of: number } {
  const fields = packTemplate(tier).flatMap((s) => [...s.fields]);
  return { filled: fields.filter((f) => (p.form.values[f.id] ?? "") !== "").length, of: fields.length };
}

// --- The contacts, by purpose ---
// Rule: a form that needs "who to send to" calls the contact of that purpose; with none of that purpose, the main focal person.
export const contactsOf = (p: Profile): Row[] => p.form.rows["contacts"] ?? [];
export function contactFor(p: Profile, purpose: string): Row | undefined {
  const all = contactsOf(p);
  return all.find((c) => c["role"] === purpose) ?? all.find((c) => c["role"] === "Main focal person") ?? all[0];
}

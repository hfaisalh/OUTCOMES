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
 * - Rule: something that runs out (accounts, insurance, a permission) is flagged from its own date, whatever the profile's standing.
 */

import { assess, type Assessed } from "./assessment.js";
import { addDaysTo, addMonthsTo, cleanForm, filledShare, missingOf, type FormData, type Row } from "./forms.js";
import { DECLARATIONS, DOCUMENTS, POLICIES, PROFILE } from "./templates.js";
import type { Profile, Stamp } from "./types.js";

export const VALID_MONTHS = 12;
export const DUE_SOON_DAYS = 60;

// --- Saving and confirming ---
export function saveProfile(p: Profile, sent: unknown, who: Stamp): { value: Profile } | { error: string } {
  const r = cleanForm(PROFILE, p.form, sent);
  if ("error" in r) return r;
  const { confirmed: _was, ...rest } = p;
  return { value: { ...rest, form: r.value, changed: who } };
}
export function confirmProfile(p: Profile, who: Stamp): { value: Profile } | { error: string } {
  const missing = missingOf(PROFILE, p.form);
  if (missing.length > 0) return { error: `Not complete yet. Still needed: ${missing.slice(0, 6).join("; ")}${missing.length > 6 ? `, and ${missing.length - 6} more` : ""}.` };
  return { value: { ...p, confirmed: who } };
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

// --- The contacts, by purpose ---
// Rule: a form that needs "who to send to" calls the contact of that purpose; with none of that purpose, the main focal person.
export const contactsOf = (p: Profile): Row[] => p.form.rows["contacts"] ?? [];
export function contactFor(p: Profile, purpose: string): Row | undefined {
  const all = contactsOf(p);
  return all.find((c) => c["role"] === purpose) ?? all.find((c) => c["role"] === "Main focal person") ?? all[0];
}

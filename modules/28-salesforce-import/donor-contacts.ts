/**
 * donor-contacts.ts
 *
 * What it does: reads email, phone and postcode from the Salesforce reports and the CRM Donors export, and says whether two donors' details are the same (DECISIONS 405).
 * Who calls it: donor-match.ts and app/session/donor-finder.ts. Depends on: matching.ts and files.ts. Pure.
 * Data flow: parsed files in; for each donor, the details as comparable text. Only the verdicts (same or different) ever leave this step.
 *
 * Rules:
 * - Rule: contact details are compared in the browser and never saved or sent.
 * - Rule: a phone is compared by its digits without the country code or leading zero; an email without capitals; a postcode without spaces.
 * - Rule: "same" means any one value in common. "different" means both sides have values and none agree. With nothing on one side there is no verdict.
 */

import { donorOf } from "./matching.js";
import type { SfRecord } from "./files.js";

export interface Contact { emails: Set<string>; phones: Set<string>; postcodes: Set<string> }
export type Contacts = Map<string, Contact>;
export type Verdict = "same" | "different";
export interface Verdicts { email?: Verdict; phone?: Verdict; postcode?: Verdict }

export const emailKey = (s: string): string => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) ? s.trim().toLowerCase() : "");
export function phoneKey(s: string): string {
  const d = s.replace(/\D/g, "").replace(/^00/, "").replace(/^44/, "").replace(/^0+/, "");
  return d.length >= 9 && !/^(\d)\1+$/.test(d) ? d.slice(-10) : "";
}
const UK_POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;
export const postcodeKey = (s: string): string => (UK_POSTCODE.exec(s)?.[0] ?? "").replace(/\s/g, "").toUpperCase();

function add(all: Contacts, id: string, emails: string[], phones: string[], postcodes: string[]): void {
  if (id === "") return;
  const c = all.get(id) ?? { emails: new Set<string>(), phones: new Set<string>(), postcodes: new Set<string>() };
  for (const [set, values, key] of [[c.emails, emails, emailKey], [c.phones, phones, phoneKey], [c.postcodes, postcodes, postcodeKey]] as const) for (const v of values) if (key(v)) set.add(key(v));
  all.set(id, c);
}

// --- The files, recognised by their headings ---
const has = (file: SfRecord[], ...columns: string[]): boolean => columns.every((c) => c in (file[0] ?? {}));
const SF_DONOR = "Gift Transaction: Donor: Legacy Donor Name";
export const isSfContactFile = (f: SfRecord[]): boolean => has(f, SF_DONOR, "Gift Transaction: Donor: Email") || has(f, "Legacy Donor Name", "Billing Address");
export const isCrmDonorFile = (f: SfRecord[]): boolean => has(f, "Donor ID") && (has(f, "Email") || has(f, "Postcode") || has(f, "Mobile")) && !has(f, "Order No");

// The old website's orders with donor details: the only place a donor who never gave on the new system is named (DECISIONS 407).
export const isOldDonorFile = (f: SfRecord[]): boolean => has(f, "CRM donor ID") && (has(f, "Email (as given)") || has(f, "Donor name (as given)") || has(f, "Postcode (as given)"));

export function sfContacts(files: SfRecord[][]): Contacts {
  const all: Contacts = new Map();
  for (const file of files.filter(isSfContactFile)) {
    for (const r of file) add(all, donorOf(r[SF_DONOR] ?? r["Legacy Donor Name"] ?? "").no, [r["Gift Transaction: Donor: Email"] ?? ""], [r["Gift Transaction: Donor: Phone"] ?? ""], [r["Billing Address"] ?? ""]);
  }
  return all;
}

export function crmContacts(files: SfRecord[][]): Contacts {
  const all: Contacts = new Map();
  for (const file of files.filter(isCrmDonorFile)) {
    for (const r of file) add(all, (r["Donor ID"] ?? "").trim(), [r["Email"] ?? ""], [r["Mobile"] ?? "", r["Phone"] ?? "", r["WhatsApp"] ?? ""], [r["Postcode"] ?? ""]);
  }
  for (const file of files.filter(isOldDonorFile)) {
    for (const r of file) { const id = (r["CRM donor ID"] ?? "").trim(); if (id !== "0") add(all, id, [r["Email (as given)"] ?? ""], [], [r["Postcode (as given)"] ?? ""]); }
  }
  return all;
}

// The CRM's own name for each donor, from the Donors export.
// Rule (DECISIONS 407): the Donors export wins; a donor it does not list takes the name on their old-website orders.
export function crmDonorNames(files: SfRecord[][]): Map<string, string> {
  const old = files.filter(isOldDonorFile).flat().map((r) => [(r["CRM donor ID"] ?? "").trim(), (r["CRM donor"] || r["Donor name (as given)"] || "").trim()] as const);
  const current = files.filter(isCrmDonorFile).flat().map((r) => [(r["Donor ID"] ?? "").trim(), (r["Donor name"] ?? "").trim()] as const);
  return new Map([...old, ...current].filter(([id, name]) => id !== "" && id !== "0" && name !== ""));
}

// --- Comparing two donors ---
const verdict = (a: Set<string>, b: Set<string>): Verdict | undefined => (a.size === 0 || b.size === 0 ? undefined : [...a].some((x) => b.has(x)) ? "same" : "different");
export function compare(a: Contact | undefined, b: Contact | undefined): Verdicts {
  if (!a || !b) return {};
  const email = verdict(a.emails, b.emails), phone = verdict(a.phones, b.phones), postcode = verdict(a.postcodes, b.postcodes);
  return { ...(email ? { email } : {}), ...(phone ? { phone } : {}), ...(postcode ? { postcode } : {}) };
}

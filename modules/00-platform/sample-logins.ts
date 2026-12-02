/**
 * sample-logins.ts
 *
 * What it does: the sample people of a sandbox (DECISIONS 419): one sign-in for each sample partner, and an administrator, an approver and a viewer for each sample funder, so the Users page shows the whole ecosystem and each can be tried.
 * Who calls it: modules/00-platform/outcomes/sample.ts (load and remove) and the tests. Depends on: logins.ts and the funder role. Pure apart from making a random secret.
 * Data flow: the sample partners and funders in; the accounts to add out. Removal finds them by their address.
 *
 * Rules:
 * - Rule: nobody knows their password. Each is made with a long random secret that is never shown, so none can sign in until an administrator presses New password and gives a temporary one (which must then be changed at the first sign-in).
 * - Rule: every sample address ends with @sample.example (a reserved address that can never receive mail), so removal takes exactly these and never a real person.
 * - Rule: an address already in use is left alone, so loading again adds nothing twice.
 */

import { randomBytes } from "node:crypto";
import { FUNDER_ROLE, type FunderAccess } from "../29-proposals/funder-access.js";
import { hashPassword, PARTNER_ROLE, type Login } from "./logins.js";

export const SAMPLE_LOGIN_DOMAIN = "@sample.example";
export const isSampleLogin = (l: { email: string }): boolean => l.email.endsWith(SAMPLE_LOGIN_DOMAIN);
const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const secret = (): string => hashPassword(randomBytes(32).toString("hex"));

export function sampleLogins(existing: Login[], partners: { id: string; name: string }[], funders: { id: string; name: string }[]): Login[] {
  const taken = new Set(existing.map((l) => l.email));
  const out: Login[] = [];
  const add = (l: Omit<Login, "hash" | "mustChange">) => { if (!taken.has(l.email)) { taken.add(l.email); out.push({ ...l, hash: secret(), mustChange: true }); } };
  // Rule (DECISIONS 421): each sample partner has an administrator and a field officer.
  for (const p of partners) {
    add({ email: `admin.${slug(p.name)}${SAMPLE_LOGIN_DOMAIN}`, name: `${p.name} Administrator (sample user)`, role: PARTNER_ROLE, partnerId: p.id, access: "admin" });
    add({ email: `field.${slug(p.name)}${SAMPLE_LOGIN_DOMAIN}`, name: `${p.name} Field officer (sample user)`, role: PARTNER_ROLE, partnerId: p.id, access: "field" });
  }
  const levels: [FunderAccess, string][] = [["admin", "Administrator"], ["programmes", "Programmes manager"], ["compliance", "Compliance manager"]];
  for (const f of funders) for (const [access, word] of levels) add({ email: `${access}.${slug(f.name)}${SAMPLE_LOGIN_DOMAIN}`, name: `${f.name} ${word} (sample user)`, role: FUNDER_ROLE, funderId: f.id, access });
  return out;
}

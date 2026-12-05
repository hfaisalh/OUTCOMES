/**
 * one-person.ts
 *
 * What it does: lets one person use several organisations with one email and one password (DECISIONS 473), as the account menus of Microsoft, Google and Facebook do.
 * Who calls it: signin-handler.ts (at sign-in, when switching and when a password is changed), the places that add an account, and api/me.ts through withMyOrgs.
 * Depends on: store.ts, logins.ts, launch-token.ts, http.ts.
 *
 * How it works: an account still sits in each organisation, with that organisation's role for the person. What makes them one person is that the SAME email
 * and the SAME password open each of them.
 *
 * Rules:
 * - Rule: at sign-in, every organisation where the email has an active account that the typed password opens is the person's. They land in one and may switch to the others.
 * - Rule: an account the typed password does not open is not theirs for this sign-in, even with the same email. So nobody gains an organisation by knowing an email,
 *   and an administrator who sets a password on an account in their own organisation gains nothing in another.
 * - Rule: adding a person who already uses OUTCOMES asks for no password. Their new account takes the password they already have, and they are not made to change it.
 * - Rule: when a person changes their password, it changes in every organisation they signed in to with it.
 * - Rule: switching checks again that the account is still there and still on, and gives the role that organisation gives them. Nothing is carried over from the one they left.
 * - Rule: a platform administrator is apart from this: their account is in the platform's own place and is never copied into an organisation.
 */

import { marksOf, namesOf } from "./photo.js";
import { sessionCookie, signToken, type Claims } from "./launch-token.js";
import { checkPassword, isActive, normEmail, PLATFORM_ORG, sessionPartsFor, type Login } from "./logins.js";
import { json, nowSeconds, sessionOf, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import type { Store } from "./store.js";

const accountOf = (logins: Login[] | undefined, email: string): Login | undefined => (logins ?? []).find((l) => l.email === email && isActive(l));

/** The other organisations this email and password also open, beside `home`. */
export async function alsoIn(store: Store, orgs: string[], home: string, email: unknown, password: unknown): Promise<string[]> {
  const e = normEmail(email), out: string[] = [];
  if (typeof password !== "string" || e === "") return out;
  for (const org of orgs) {
    if (org === home || org === PLATFORM_ORG) continue;
    const l = accountOf((await store.getConfig(org))?.logins, e);
    if (l && checkPassword(password, l.hash)) out.push(org);
  }
  return out;
}

/** The locked password of a person who already uses OUTCOMES, or undefined for someone new. Never a platform administrator's. */
export async function knownHash(store: Store, email: unknown): Promise<string | undefined> {
  const e = normEmail(email);
  if (e === "") return undefined;
  for (const org of await store.listOrgs()) {
    if (org === PLATFORM_ORG) continue;
    const l = accountOf((await store.getConfig(org))?.logins, e);
    if (l && !l.mustChange) return l.hash; // a temporary password nobody has chosen yet is not a person's own
  }
  return undefined;
}

/** After a person changed their password in one organisation: the same new password in the others they signed in to. */
export async function samePasswordIn(store: Store, orgs: string[] | undefined, from: string, email: string, hash: string): Promise<void> {
  for (const org of orgs ?? []) {
    if (org === from || org === PLATFORM_ORG) continue;
    const config = await store.getConfig(org);
    if (config && accountOf(config.logins, email)) await store.putConfig(org, { ...config, logins: (config.logins ?? []).map((l) => (l.email === email ? { ...l, hash } : l)) });
  }
}

/** A person who is not a platform administrator moves to another of their organisations. */
export async function switchOwn(req: HttpRequest, d: Deps, c: Claims): Promise<HttpResponse> {
  const want = typeof (req.body as { org?: unknown } | undefined)?.org === "string" ? (req.body as { org: string }).org : "";
  if (!c.sub.startsWith("login-") || !(c.orgs ?? []).includes(want) || want === PLATFORM_ORG) return json(403, { error: "Your account may not switch to that organisation." });
  const config = await d.store.getConfig(want);
  const login = accountOf(config?.logins, c.sub.slice(6));
  if (!config || !login) return json(403, { error: "Your account in that organisation is no longer there, or is switched off." });
  const parts = sessionPartsFor(login, (await d.store.getConfig(PLATFORM_ORG))?.privileges, config.privileges);
  const now = nowSeconds(d);
  // Only what this organisation gives the person: its role, and its partner or funder if the account is one.
  const next: Claims = { typ: "session", jti: d.newId(), sub: c.sub, name: login.name, org: want, perms: parts.perms, ...(parts.partner ? { partner: parts.partner } : {}), ...(parts.funder ? { funder: parts.funder } : {}), ...(c.orgs ? { orgs: c.orgs } : {}), iat: now, exp: c.exp };
  return json(200, { ok: true }, { "set-cookie": sessionCookie(signToken(d.secrets.session, next), Math.max(1, c.exp - now)), "cache-control": "no-store" });
}

/** The answer to "who am I" also lists the person's organisations with their names, so the account menu can offer them. */
export const withMyOrgs = (me: (req: HttpRequest, d: Deps) => Promise<HttpResponse>) => async (req: HttpRequest, d: Deps): Promise<HttpResponse> => {
  const res = await me(req, d);
  const c = sessionOf(req, d);
  if (res.status !== 200 || !c || c.platform === true || !c.orgs || c.orgs.length < 2 || typeof res.body !== "object" || res.body === null) return res;
  const orgLabels: Record<string, string> = {};
  for (const org of c.orgs) orgLabels[org] = (await d.store.getConfig(org))?.orgName ?? org;
  return { ...res, body: { ...res.body, orgs: c.orgs, orgLabels, orgMarks: await marksOf(d, c.orgs), orgKinds: (await namesOf(d, c.orgs)).orgKinds } }; // each organisation's mark, for the account menu (DECISIONS 535)
};

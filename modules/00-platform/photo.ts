/**
 * photo.ts
 *
 * What it does: a person's own profile photo, and the small round pictures who-am-I sends for the account menu (DECISIONS 535). Answers POST /api/owner-login { action: "photo-set", photo }.
 * Who calls it: signin-handler.ts (the request) and handlers.ts and one-person.ts (who-am-I). Depends on: the picture rule (modules/43-pictures), the accounts (logins.ts) and the store.
 * Data flow: a small picture made in the browser in; it is checked and kept on the person's own account, in each organisation they belong to. Who-am-I gives back the person's photo and the mark of each organisation in their menu.
 *
 * Rules:
 * - Rule: a person changes only their own photo. The account is the one they are signed in with: a request cannot name another.
 * - Rule: an account that signs in from the CRM has no record here, so its photo is not kept.
 * - Rule (DECISIONS 473): one person is one photo. It is copied to their account in each of their other organisations.
 * - Rule: an organisation's mark is its public logo made small, so it may be shown to anyone who may switch to that organisation.
 */

import { cleanPicture } from "../43-pictures/picture.js";
import { json, sessionOf, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import type { Claims } from "./launch-token.js";
import { PLATFORM_ORG } from "./logins.js";
import { defaultConfig } from "./store.js";

const emailOf = (c: Claims): string => (c.sub.startsWith("login-") ? c.sub.slice(6) : "");
const homeOf = (c: Claims): string => (c.platform === true ? PLATFORM_ORG : c.org);

export async function photoSet(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const c = sessionOf(req, d);
  if (!c) return json(401, { error: "Please sign in first." });
  const email = emailOf(c);
  if (email === "") return json(400, { error: "This account signs in from the CRM, so its photo is not kept here." });
  const r = cleanPicture(((req.body ?? {}) as Record<string, unknown>)["photo"], "photo");
  if ("error" in r) return json(400, { error: r.error });
  // The person's own account where they are signed in, then the same person in their other organisations.
  let kept = 0;
  for (const org of [...new Set([homeOf(c), ...(c.platform === true ? [] : (c.orgs ?? []).filter((o) => o !== PLATFORM_ORG))])]) {
    const config = (await d.store.getConfig(org)) ?? (org === homeOf(c) ? defaultConfig() : null);
    if (!config || !(config.logins ?? []).some((l) => l.email === email)) continue;
    kept++;
    await d.store.putConfig(org, { ...config, logins: (config.logins ?? []).map((l) => { if (l.email !== email) return l; const { photo: _was, ...rest } = l; return r.value === "" ? rest : { ...rest, photo: r.value }; }) });
  }
  if (kept === 0) return json(400, { error: "Your account was not found, so the photo was not kept." });
  return json(200, { ok: true });
}

// The signed-in person's own photo, "" when they have none.
export async function photoOf(d: Deps, c: Claims): Promise<string> {
  const email = emailOf(c);
  return email === "" ? "" : ((await d.store.getConfig(homeOf(c)))?.logins ?? []).find((l) => l.email === email)?.photo ?? "";
}

// The mark of each organisation that has one, by its code.
export async function marksOf(d: Deps, orgs: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const org of orgs) { const mark = (await d.store.getConfig(org))?.orgProfile?.mark; if (mark) out[org] = mark; }
  return out;
}

// The name and kind of each organisation, by its code, so the account menu can say a name people know and mark a sandbox (DECISIONS 537).
export async function namesOf(d: Deps, orgs: string[]): Promise<{ orgLabels: Record<string, string>; orgKinds: Record<string, string> }> {
  const orgLabels: Record<string, string> = {}, orgKinds: Record<string, string> = {};
  for (const org of orgs) { const c = await d.store.getConfig(org); if (c?.orgName) orgLabels[org] = c.orgName; if (c?.orgKind) orgKinds[org] = c.orgKind; }
  return { orgLabels, orgKinds };
}

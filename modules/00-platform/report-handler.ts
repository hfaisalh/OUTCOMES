/**
 * report-handler.ts
 *
 * What it does: the public report page (DECISIONS 355). A donor opens the link in a message, proves it is them with the password from the message or a code emailed to them, and sees their report. It answers GET and POST on /r/<organisation>/<token>, which vercel.json rewrites to /api/outcomes?report=<token>&org=<organisation> (the host allows only twelve functions, and api/ already has twelve).
 * Who calls it: outcomes-handler.ts, before it looks for a staff session. Depends on: the outbox and report page modules, logins.ts (the password scheme), report-cookie.ts, guard.ts (the flood limit) and the store.
 * Data flow: the request in; an HTML page, or a redirect that sets the one-hour cookie, out. A try is written on the message itself, in the saved setup.
 *
 * Rules:
 * - Rule: nothing here uses or makes a staff or partner session. It answers a plain "Not found." when the Communications outbox is off or the organisation is unknown.
 * - Rule: a link that does not exist, one switched off and a wrong password look and read the same, and take the same time (a dummy password check is made when there is no real one). Only a real link that is locked says to try again later.
 * - Rule: a wrong try is saved on the message, so five wrong tries in fifteen minutes lock it on every server instance. On top of that this function limits one caller to 20 wrong tries and one organisation to 300 in fifteen minutes, in memory, so a flood cannot make the setup be written over and over.
 * - Rule: a code is emailed through the organisation's mail server (mailer.ts), or Deps.codeSender where a test gives one. With neither there is none: the page then says codes are not switched on, and offers the password only if the message carried one.
 * - Rule: every page is sent with no-store, a same-origin referrer policy, noindex, a frame ban and a strict content policy, and holds no script but /report-page.js. The policy is same-origin and not no-referrer on purpose: with no-referrer a browser sends Origin: null on a form post, and the cross-site refusal (guard.ts) would turn every donor away. No other site is told where a donor came from either way.
 */

import type { CodeSender } from "../25-report-page/sender.js";
import { codeSenderFor } from "./mailer.js";
import { allocatable } from "../04b-commitments/commitments.js";
import { perPeriodRule } from "../05-outcomes/outcomes.js";
import { behindByKey } from "../09-allocation/missed-payment.js";
import { migrateGiftProjects } from "../06-projects/projects.js";
import type { SavedFeatures } from "../02-project-rules/kind-features.js";
import { featureOn } from "../20-platform/features.js";
import { reportFieldsOf } from "../22-templates/report-fields.js";
import { emptyOutbox, type Instruction, type Outbox } from "../23-outbox/types.js";
import { accessOf, addAccess, lockedFor, sameSecret } from "../25-report-page/access.js";
import { checkCode, issueCode, newCode } from "../25-report-page/codes.js";
import { maskEmail } from "../25-report-page/donor-email.js";
import { codeAskPage, codeEntryPage, lockedPage, noCodePage, passwordPage, WRONG } from "../25-report-page/page-forms.js";
import { reportPage } from "../25-report-page/page-report.js";
import { reportModel } from "../25-report-page/view.js";
import { cryptoBytes } from "../25-report-page/words.js";
import { makeLimiter, callerOf, WINDOW_MS } from "./guard.js";
import { cookieName, grantOk, grantValue, setCookie } from "./report-cookie.js";
import { checkPassword, hashPassword } from "./logins.js";
import { readCookie } from "./launch-token.js";
import { text, type Deps, type HttpRequest, type HttpResponse } from "./http.js";
import { gatherOf } from "./outcomes/outbox.js";
import { newState } from "./outcomes/state.js";
import { setupOf } from "./store.js";
import { createHmac } from "node:crypto";

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; script-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const callerLimit = makeLimiter(20, WINDOW_MS), orgLimit = makeLimiter(300, WINDOW_MS);
let dummy = ""; // a password hash nobody knows, so a try on a link that does not exist costs as much as a real one
const page = (status: number, body: string, extra: Record<string, string> = {}): HttpResponse => ({ status, body, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "same-origin", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "content-security-policy": CSP, ...extra } });
const notFound = (): HttpResponse => ({ ...text(404, "Not found."), headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

type Mode = "password" | "code" | "no-code" | "none";
function modeOf(i: Instruction, box: Outbox, email: string | undefined, sender: CodeSender | undefined): Mode {
  const hasPassword = accessOf(i.access).passwordHash !== "";
  if ((box.settings.protection ?? "code") === "password") return hasPassword ? "password" : "none";
  if (email && sender) return "code";
  return i.flags["with_password"] === true && hasPassword ? "password" : "no-code"; // the password is a way in only if the message really carried it
}

export async function handleReport(req: HttpRequest, d: Deps): Promise<HttpResponse> {
  const org = req.query["org"] ?? "", token = req.query["report"] ?? "";
  if ((req.method !== "GET" && req.method !== "POST") || !/^[A-Za-z0-9_-]{1,64}$/.test(org) || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return notFound();
  const now = d.nowMs(), nowSec = Math.floor(now / 1000), who = callerOf(req);
  if (callerLimit.blocked(who, now) || orgLimit.blocked(org, now)) return page(429, lockedPage(""), { "retry-after": String(Math.max(callerLimit.retrySeconds(who, now), 60)) });
  const config = await d.store.getConfig(org);
  if (!config || !featureOn(config.features, "outbox")) return notFound();
  const sender = codeSenderFor(d, config); // Rule (DECISIONS 357): the code is emailed through the organisation's own mail server
  const box = (config.outbox as Outbox | undefined) ?? emptyOutbox();
  const orgName = box.settings.organisation || config.orgName || "";
  let i: Instruction | undefined;
  for (const x of box.records) if (sameSecret(x.reportToken, token)) i = x; // every record is compared, so the time does not say where a match was
  const live = i !== undefined && accessOf(i.access).revokedAt === "";
  const tooMany = (): void => { callerLimit.fail(who, now); orgLimit.fail(org, now); };
  const save = (access: ReturnType<typeof accessOf>): Promise<void> => d.store.putConfig(org, { ...config, outbox: { ...box, records: box.records.map((x) => (x.id === i?.id ? { ...x, access } : x)) } });
  const email = i && box.settings.keepDonorEmail === true ? config.donorEmails?.[i.donorId] : undefined;
  const mode: Mode = live && i ? modeOf(i, box, email, sender) : "password";
  const masked = email ? maskEmail(email) : "";
  const secret = d.secrets.session;
  const form = (message = ""): HttpResponse => page(200, mode === "code" ? (accessOf(i?.access).code ? codeEntryPage(orgName, masked, message) : codeAskPage(orgName, masked, message)) : mode === "no-code" ? noCodePage(orgName) : passwordPage(orgName, message));
  const grant = (kind: "p" | "c", bind: string): HttpResponse => ({ status: 303, headers: { location: `/r/${org}/${token}`, "set-cookie": setCookie(cookieName(kind, token), grantValue(secret, kind, org, bind, nowSec), org), "cache-control": "no-store" } });

  const locked = live && i ? lockedFor(i.access, now) : 0;
  if (req.method === "GET") {
    if (locked > 0) return page(429, lockedPage(orgName), { "retry-after": String(locked) });
    const cookies = req.headers["cookie"];
    const granted = live && i !== undefined && (mode === "password" ? grantOk(secret, readCookie(cookies, cookieName("p", token)), "p", org, token, nowSec) : mode === "code" ? grantOk(secret, readCookie(cookies, cookieName("c", token)), "c", org, i.donorId, nowSec) : false);
    if (!granted || !i) return form();
    const todayStr = new Date(now).toISOString().slice(0, 10);
    const workOrders = await d.store.listWorkOrders(org);
    const fw = setupOf(config).frameworks;
    const S = newState(config, migrateGiftProjects(config.projects ?? [], config.giftProjects ?? []), new Date(now).toISOString());
    const behind = behindByKey(allocatable(workOrders, perPeriodRule(fw), todayStr), todayStr);
    const gather = gatherOf({ S, config, fw, behind, todayStr }, workOrders);
    return page(200, reportPage(reportModel(i, { gather, library: S.templates.records, extras: reportFieldsOf(S.outcomeTypes, (config.kindFeatures ?? {}) as SavedFeatures), box, graceDays: S.graceDays, renewalDays: S.renewalDays, org, orgName, showOthers: mode === "code" })));
  }

  // --- A try ---
  const body = (req.body ?? {}) as Record<string, unknown>;
  const act = typeof body["do"] === "string" ? body["do"] : "";
  if (!live || !i) { dummy = dummy || hashPassword("not-a-real-password"); checkPassword(String(body["password"] ?? "").slice(0, 100), dummy); tooMany(); return page(200, passwordPage(orgName, WRONG)); }
  if (locked > 0) return page(429, lockedPage(orgName), { "retry-after": String(locked) });
  const at = new Date(now).toISOString();
  if (act === "password" && mode === "password") {
    const ok = checkPassword(String(body["password"] ?? "").slice(0, 100), accessOf(i.access).passwordHash);
    if (ok) { await save(addAccess(i.access, "opened", at)); return grant("p", token); }
    let access = addAccess(i.access, "wrong", at);
    if (lockedFor(access, now) > 0) access = addAccess(access, "locked", at); // the moment it locks is on the record
    await save(access); tooMany();
    return lockedFor(access, now) > 0 ? page(429, lockedPage(orgName)) : page(200, passwordPage(orgName, WRONG));
  }
  if (mode === "code" && email && sender && act === "send_code") {
    if (accessOf(i.access).log.filter((e) => e.outcome === "code-sent" && now - Date.parse(e.at) < WINDOW_MS).length >= 5) return page(429, lockedPage(orgName));
    const code = newCode(cryptoBytes);
    const hash = (c: string): string => createHmac("sha256", secret).update(`code|${org}|${i?.id}|${c}`).digest("hex");
    if (!(await sender.send(email, code, orgName))) return page(200, codeAskPage(orgName, masked, "We could not send the code. Try again later."));
    await save(issueCode(i.access, now, code, hash));
    return page(200, codeEntryPage(orgName, masked));
  }
  if (mode === "code" && act === "code") {
    const hash = (c: string): string => createHmac("sha256", secret).update(`code|${org}|${i?.id}|${c}`).digest("hex");
    const r = checkCode(i.access, now, String(body["code"] ?? "").slice(0, 12), hash);
    const after = r.verdict === "wrong" && lockedFor(r.access, now) > 0 ? addAccess(r.access, "locked", at) : r.access;
    await save(after);
    if (r.verdict === "ok") return grant("c", i.donorId);
    if (r.verdict === "wrong") { tooMany(); return lockedFor(after, now) > 0 ? page(429, lockedPage(orgName)) : page(200, codeEntryPage(orgName, masked, "That code did not work. Check it and try again.")); }
    return page(200, codeAskPage(orgName, masked, "That code has run out. Ask for a new one."));
  }
  return form();
}

/**
 * page-forms.ts
 *
 * What it does: the pages that stand in front of a report (DECISIONS 355): the password form, the page that offers to email a code and takes it, the "try again later" page, and the plain pages for a switched-off page. All words are for a donor, in plain language.
 * Who calls it: the server's report handler (modules/00-platform/report-handler.ts) and the tests. Depends on: page-shell.ts. Pure.
 * Data flow: the organisation's name and a short message in; an HTML page out.
 *
 * Rules:
 * - Rule: a link that does not exist, one that was switched off and a password that is wrong all show the same form and say the same words, so nobody can tell them apart from outside. Only a link that is really locked says "try again later".
 * - Rule: the page never says which part was wrong and never shows an address in full: where it names the address a code goes to, it is masked.
 * - Rule: a form posts to the address it is on, so nothing about the report is in a second address.
 */

import { escapeHtml } from "../22-templates/render.js";
import { shell, withoutPrint } from "./page-shell.js";

export const WRONG = "That did not work. Check the password and the link, or ask the organisation for a new link.";
const page = (title: string, org: string, inner: string): string => withoutPrint(shell(title, org, `<main class="rp-card">${inner}</main>`));
const msg = (m: string): string => (m === "" ? "" : `<p class="rp-msg" role="alert">${escapeHtml(m)}</p>`);

export const passwordPage = (org: string, message = ""): string => page("Open your report", org, `<h1>Open your report</h1><p class="rp-mu">Type the password you were given with the link.</p>${msg(message)}<form method="post" action=""><input type="hidden" name="do" value="password"><label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="off" autocapitalize="off" required><button class="rp-btn" type="submit">Open the report</button></form>`);

export const codeAskPage = (org: string, masked: string, message = ""): string => page("Open your report", org, `<h1>Open your report</h1><p class="rp-mu">To keep your report private we email a code to ${escapeHtml(masked)}.</p>${msg(message)}<form method="post" action=""><input type="hidden" name="do" value="send_code"><button class="rp-btn" type="submit">Email me a code</button></form>`);

export const codeEntryPage = (org: string, masked: string, message = ""): string => page("Enter your code", org, `<h1>Enter your code</h1><p class="rp-mu">We sent a six digit code to ${escapeHtml(masked)}. It works for 10 minutes.</p>${msg(message)}<form method="post" action=""><input type="hidden" name="do" value="code"><label for="code">Code</label><input id="code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required><button class="rp-btn" type="submit">Open the report</button></form><form method="post" action=""><input type="hidden" name="do" value="send_code"><button class="rp-btn ghost" type="submit">Send a new code</button></form>`);

export const lockedPage = (org: string): string => page("Try again later", org, `<h1>Try again later</h1><p>There have been too many tries. Please wait a while and try again.</p>`);

// A code was asked for but this organisation cannot email one yet.
export const noCodePage = (org: string): string => page("Open your report", org, `<h1>Open your report</h1><p>This report is protected by a code sent by email, and sending codes is not switched on yet. Please ask ${escapeHtml(org === "" ? "the organisation" : org)} for the report another way.</p>`);

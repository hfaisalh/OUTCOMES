/**
 * invite.ts
 *
 * What it does: the invitation an administrator sends to a person they have just added (DECISIONS 370), because OUTCOMES does not email a new account itself. A card with the words, a Copy button and a link that opens them in the administrator's own email program.
 * Who calls it: app/users/users-page.ts and app/platform/platform-page.ts (the card; the second for a new organisation's first administrator). Depends on: the escape helper only. Pure: strings in, strings out.
 * Data flow: the name, the email and the sign-in address go in; the words and the card come out. Nothing is sent or kept.
 *
 * Rule (privacy and safety): the invitation never holds the password. The temporary password goes by phone or in person, never in a message with the email address.
 */

import { esc } from "../shared/pages";

export interface Invite { name: string; email: string }

export const INVITE_SUBJECT = "Your AMAL Platform account";

// --- The words ---
export function inviteText(i: Invite, link: string): string {
  return `Hello ${i.name},\n\nAn account has been created for you on AMAL Platform.\n\nSign in here: ${link}\nYour email: ${i.email}\n\nI will give you a temporary password separately. You will be asked to choose your own the first time you sign in.`;
}

// --- The card ---
// `mark` is the attribute its buttons carry, so each screen handles its own (DECISIONS 377).
export function inviteCardHtml(i: Invite, link: string, mark: "data-user" | "data-plat" = "data-user"): string {
  const text = inviteText(i, link);
  const mail = `mailto:${encodeURIComponent(i.email).replace(/%40/g, "@")}?subject=${encodeURIComponent(INVITE_SUBJECT)}&body=${encodeURIComponent(text)}`;
  return `<section class="card us-invite" aria-labelledby="us-ih"><h2 id="us-ih">${esc(i.name)} was added</h2>
    <p><b>No email has been sent.</b> Send this invitation yourself, and give the temporary password by phone or in person.</p>
    <label class="wf-field"><span>Invitation to ${esc(i.email)}</span><textarea id="us-invite-text" rows="8" readonly>${esc(text)}</textarea></label>
    <div class="actions"><a class="button primary" href="${esc(mail)}">Open in your email</a><button type="button" ${mark}="invite-copy">Copy the words</button><button type="button" ${mark}="invite-done">Done</button></div></section>`;
}

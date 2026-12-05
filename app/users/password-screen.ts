/**
 * password-screen.ts
 *
 * What it does: the screen where a person chooses their own password (DECISIONS 338): forced after an administrator gave them a temporary one, or opened from the account menu to change their own.
 * Who calls it: app/main.ts, when the session says the password must be changed (or Change password was pressed). Depends on: nothing. Pure.
 * Data flow: the button is handled in app/users/users-events.ts, which sends the current and the new password to the server; on success the page reloads into the app.
 * UX: three labelled fields, the rule stated, the error in words next to the button; a person who is not forced can cancel.
 */

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function passwordHtml(name: string, forced: boolean, error: string): string {
  return `<main class="signin"><div class="signin-card" role="form" aria-labelledby="pw-h">
    <div class="signin-brand"><img class="brand-mark" src="/brand/mark.svg" alt="" width="40" height="40"><span>Amal Platform<small>Fulfilment and donor feedback</small></span></div>
    <h1 id="pw-h">${forced ? "Choose your own password" : "Change your password"}</h1>
    <p class="muted">${forced ? `Hello ${esc(name)}. The password you signed in with was set for you by someone else. Choose one only you know, of 12 or more characters.` : "Choose a new password of 12 or more characters. It must be different from the current one."}</p>
    ${error ? `<div class="note warnnote" role="alert">${esc(error)}</div>` : ""}
    <label class="signin-field"><span>${forced ? "The password you signed in with" : "Current password"}</span><input id="pw-cur" type="password" autocomplete="current-password" autofocus></label>
    <label class="signin-field"><span>New password</span><input id="pw-new" type="password" autocomplete="new-password"></label>
    <label class="signin-field"><span>New password again</span><input id="pw-new2" type="password" autocomplete="new-password"></label>
    <div class="actions"><button class="primary" type="button" data-pw="save">${forced ? "Choose this password" : "Change password"}</button>${forced ? "" : '<button type="button" data-pw="cancel">Cancel</button>'}</div>
  </div></main>`;
}

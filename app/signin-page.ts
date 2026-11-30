/**
 * signin-page.ts
 *
 * What it does: the screen shown before anything else when nobody is signed in (DECISIONS 91, 250). The usual email and password form (an account made for testing, which signs in as exactly what it was made as), a note that real sign-in comes from the CRM,
 * and a link to the demo with invented data. There is no passphrase (DECISIONS 334): a platform administrator and everyone else sign in with an email and password.
 * Who calls it: app/main.ts. Depends on: nothing. Pure: it takes a few values and returns HTML.
 *
 * Rule: in the real product people come from the CRM with their role (DECISIONS 24). The email accounts are for testing the staff and partner journeys (DECISIONS 250).
 * Rule: the password goes to the server in a plain form post, never into the address.
 * Rule (DECISIONS 371): there is no self-service reset yet (it needs email sending), so a forgotten password goes to an administrator.
 */


const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `version` is the build label of this page (version, commit and time), so a person can tell which version they are on before signing in, and whether a refresh is needed.
export function signinHtml(note: string, version = ""): string {
  return `<main class="signin"><div class="signin-card">
    <div class="signin-brand"><img class="brand-mark" src="/brand/mark.svg" alt="" width="40" height="40"><span>OUTCOMES<small>Fulfilment and donor feedback</small></span></div>
    <h1>Sign in</h1>
    ${note ? `<div class="note warnnote">${esc(note)}</div>` : ""}
    <form method="post" action="/api/owner-login" class="signin-form">
      <label class="signin-field"><span>Email</span><input type="email" name="email" autocomplete="username" autocapitalize="off" spellcheck="false" required autofocus></label>
      <label class="signin-field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
      <button class="primary signin-submit" type="submit">Sign in</button>
      <p class="muted">Forgot your password? Ask your administrator to set a new one.</p>
      <p class="muted">You see only what your account allows. A partner sees only its own beneficiaries and gifts.</p>
    </form>
    <section>
      <h2>From the CRM</h2>
      <p class="muted">Open OUTCOMES from the button in your CRM. You are signed in with your CRM account, and what you can see depends on your CRM role. You need no OUTCOMES password this way.</p>
    </section>
    <p class="muted"><a href="?demo=1">Look at the demo with invented data</a>. Nothing in it is saved.</p>
    ${version ? `<p class="signin-ver muted" title="The version of this page. If it is not the latest, refresh the page.">Version ${esc(version)}</p>` : ""}
  </div></main>`;
}

export const checkingHtml = (): string => `<main class="signin"><div class="signin-card"><div class="signin-brand"><img class="brand-mark" src="/brand/mark.svg" alt="" width="40" height="40"><span>OUTCOMES</span></div><p class="muted">Checking your sign-in...</p></div></main>`;

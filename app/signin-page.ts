/**
 * signin-page.ts
 *
 * What it does: the screen shown before anything else when nobody is signed in (DECISIONS 91, 250), in two halves since DECISIONS 524: what OUTCOMES is (a headline, three lines and a picture of a gift's journey) beside the sign-in form. The usual email and password form (an account made for testing, which signs in as exactly what it was made as), a note that real sign-in comes from the CRM,
 * and a link to the demo with invented data. There is no passphrase (DECISIONS 334): a platform administrator and everyone else sign in with an email and password.
 * Who calls it: app/main.ts. Depends on: nothing. Pure: it takes a few values and returns HTML.
 *
 * Rule: in the real product people come from the CRM with their role (DECISIONS 24). The email accounts are for testing the staff and partner journeys (DECISIONS 250).
 * Rule: the password goes to the server in a plain form post, never into the address.
 * Rule (DECISIONS 371): there is no self-service reset yet (it needs email sending), so a forgotten password goes to an administrator.
 */


const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// --- The first impression (DECISIONS 524): what a person is signing in to, said in a headline, three plain lines and one picture of a gift's journey ---
// Rule: the picture is drawn from the product's own stages, not a stock image, so it shows what is behind the door and nothing that is not there.
// What the name stands for (DECISIONS 525): A, M, A, L. Shown under the name, so the page says what the product is before any detail.
export const MEANING = "Accountable Management of the Aid Lifecycle";
const JOURNEY = ["Gift received", "Partner confirmed", "Allocated to a beneficiary", "Delivered and reviewed", "Report sent to the donor"];
const POINTS: [string, string][] = [
  ["Every gift followed", "From the donor to the person it reaches, with each step recorded."],
  ["One chain of organisations", "Funders, your organisation and your partners work on the same record."],
  ["Trust kept current", "Standing profiles, due diligence and agreements, ready when they are asked for."],
];
const tick = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>`;
function heroHtml(): string {
  return `<aside class="si-hero" aria-label="About AMAL Platform">
    <div class="si-brand"><img src="/brand/mark-light.svg" alt="" width="36" height="36"><span>AMAL Platform<small>${MEANING}</small></span></div>
    <div class="si-pitch"><h2 class="si-head">Every gift, followed to the person it reaches.</h2>
      <p class="si-sub">From the donor, through each organisation, to proof of what it did.</p>
      <ul class="si-points">${POINTS.map(([t, d]) => `<li><span class="si-dot">${tick}</span><span><b>${t}</b><br>${d}</span></li>`).join("")}</ul></div>
    <figure class="si-card" aria-label="The journey of one gift"><figcaption>One gift, start to finish</figcaption>
      <ol>${JOURNEY.map((j, i) => `<li class="${i < 4 ? "done" : "now"}"><i>${i < 4 ? tick : ""}</i><span>${j}</span></li>`).join("")}</ol></figure>
    <p class="si-foot">Fulfilment and donor feedback</p></aside>`;
}

// `version` is the build label of this page (version, commit and time), so a person can tell which version they are on before signing in, and whether a refresh is needed.
export function signinHtml(note: string, version = ""): string {
  return `<main class="signin si2">${heroHtml()}<div class="si-side"><div class="signin-card">
    <h1>Sign in</h1><p class="muted si-lead">Welcome back. Use the email and password of your AMAL Platform account.</p>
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
      <p class="muted">Open AMAL Platform from the button in your CRM. You are signed in with your CRM account, and what you can see depends on your CRM role. You need no AMAL Platform password this way.</p>
    </section>
    <p class="muted"><a href="?demo=1">Look at the demo with invented data</a>. Nothing in it is saved.</p>
    ${version ? `<p class="signin-ver muted" title="The version of this page. If it is not the latest, refresh the page.">Version ${esc(version)}</p>` : ""}
  </div></div></main>`;
}

export const checkingHtml = (): string => `<main class="signin"><div class="signin-card"><div class="signin-brand"><img class="brand-mark" src="/brand/mark.svg" alt="" width="40" height="40"><span>AMAL Platform<small>${MEANING}</small></span></div><p class="muted">Checking your sign-in...</p></div></main>`;

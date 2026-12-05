/**
 * signin-page.test.ts
 *
 * What it does: tests the sign-in screen (DECISIONS 91): the form posts to the server, offers every example role, says a wrong passphrase was wrong, and never lets text become HTML.
 * Who calls it: vitest. Depends on: signin-page.ts.
 */

import { describe, expect, it } from "vitest";
import { checkingHtml, signinHtml } from "./signin-page";

describe("the sign-in screen", () => {
  it("explains CRM sign-in, posts to the server, links to the demo, and has no passphrase or role chooser (decision 334)", () => {
    const html = signinHtml("");
    expect(html).toContain("From the CRM");
    expect(html).toContain('action="/api/owner-login"');
    expect(html).toContain('type="email" name="email"');
    expect(html).toContain('type="password" name="password"');
    expect(html).not.toContain("passphrase");
    expect(html).not.toContain("Owner sign-in");
    expect(html).not.toContain("<select");
    expect(html).toContain('href="?demo=1"');
    expect(html).not.toContain("warnnote");
  });
  it("says what to do about a forgotten password (decision 371)", () => {
    expect(signinHtml("")).toContain("Forgot your password? Ask your administrator");
  });
  it("shows what went wrong, safely", () => {
    expect(signinHtml("That email or password is not right.")).toContain("That email or password is not right.");
    expect(signinHtml("<img src=x>")).not.toContain("<img src=x>"); // the typed text is shown as text; the only image is our own logo mark
    expect(signinHtml("<img src=x>")).toContain("&lt;img src=x&gt;");
  });
  it("says what a person is signing in to, beside the form (decision 524)", () => {
    const html = signinHtml("");
    expect(html).toContain("Every gift, followed to the person it reaches.");
    expect(html).toContain("Accountable Management of the Aid Lifecycle"); // what the name stands for, under the name (decision 525)
    expect(html).toContain("Report sent to the donor"); // the last stage of the gift's journey in the picture
    expect(html.indexOf("si-hero")).toBeLessThan(html.indexOf("<h1>Sign in</h1>")); // read first, then the form
    expect(html.match(/<h1/g)?.length).toBe(1); // one main heading: the form's
    expect(html).not.toMatch(/MWF|Minhaj/); // generic words, the page serves every organisation
  });
  it("has a short waiting screen while the session is checked", () => {
    expect(checkingHtml()).toContain("Checking your sign-in");
  });
});

describe("the version on the sign-in screen", () => {
  it("shows the build label under the card, so a person can tell which version they are on before signing in", () => {
    expect(signinHtml("", "v0.1.0 · abc1234 · 28/11/26 10:00 UTC")).toContain("Version v0.1.0 · abc1234 · 28/11/26 10:00 UTC");
  });
  it("shows nothing when there is no label, and escapes one", () => {
    expect(signinHtml("")).not.toContain("signin-ver");
    expect(signinHtml("", "<b>x</b>")).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

/** org-menu.test.ts: the organisation switcher in the user menu of a platform administrator (decision 333). */
import { describe, expect, it } from "vitest";
import { orgMenu, signInLabel } from "./org-menu";

describe("the organisation switcher", () => {
  it("lists each organisation as a button, marks where you are, and labels a sandbox", () => {
    const html = orgMenu(["mwf", "sandbox"], "mwf");
    expect(html).toContain("Organisations");
    expect(html).toContain('data-org="_platform"'); // the button to the platform console
    expect(html).toContain("Platform settings");
    expect(html).toContain('data-action="switch-org" data-org="sandbox"');
    expect(html).toContain('aria-current="true"'); // only the one you are in
    expect(html.match(/aria-current/g)?.length).toBe(1);
    expect(html).toContain("\u2713"); // the tick
    expect(html).toContain('<span class="pm-tag">sandbox</span>');
  });
  it("shows nothing to anyone who has no organisations to switch to, and escapes a name", () => {
    expect(orgMenu(undefined, "mwf")).toBe("");
    expect(orgMenu([], "mwf")).toBe("");
    expect(orgMenu(["<b>x</b>"], "mwf")).toContain("&lt;b&gt;x&lt;/b&gt;");
  });
});

describe("the top bar's sign-in label", () => {
  it("tells the truth about how the person came in", () => {
    expect(signInLabel({ platform: true, email: "a@b.org" })).toBe("Platform administrator");
    expect(signInLabel({ email: "a@b.org" })).toBe("Signed in with email and password");
    expect(signInLabel({})).toBe("Signed in from the CRM");
  });
});

describe("a person who belongs to several organisations (decision 473)", () => {
  it("sees them by name under Your organisations, with no way to the platform console", () => {
    const html = orgMenu(["alpha", "beta"], "alpha", false, { alpha: "Alpha Trust", beta: "Beta Trust" });
    expect(html).toContain("Your organisations");
    expect(html).toContain("Beta Trust");
    expect(html).toContain('data-action="switch-org" data-org="beta"');
    expect(html).not.toContain("Platform settings");
  });
  it("is told in the top bar which one they are in and that they can switch", () => {
    expect(signInLabel({ email: "a@b.org", org: "alpha", orgs: ["alpha", "beta"], orgLabels: { alpha: "Alpha Trust" } })).toBe("Alpha Trust · 1 of your 2 organisations, switch in your account menu");
  });
});

describe("the organisations are listed by name (decision 537)", () => {
  it("shows the name people know, with the short code small beside it for a platform administrator", () => {
    const html = orgMenu(["mwf", "mwf2"], "mwf", true, { mwf: "Minhaj Welfare Foundation", mwf2: "Minhaj Welfare Foundation" }, {}, { mwf2: "test" });
    expect(html).toContain('Minhaj Welfare Foundation<span class="pm-code">mwf</span>');
    expect(html).toContain('<span class="pm-code">mwf2</span>'); // two with one name are told apart by the code
    expect(html).toMatch(/av-t\d" aria-hidden="true">MF</); // the initials come from the name
    expect(html.match(/pm-tag/g)?.length).toBe(1); // a sandbox is known by its kind, not by its code
  });
  it("lists an organisation with no name yet by its code, once", () => {
    const html = orgMenu(["newone"], "newone", true, {});
    expect(html).toContain(">newone<");
    expect(html).not.toContain("pm-code");
  });
  it("shows no code to a person who is not a platform administrator", () => {
    expect(orgMenu(["alpha", "beta"], "alpha", false, { alpha: "Alpha Trust", beta: "Beta Trust" })).not.toContain("pm-code");
  });
});

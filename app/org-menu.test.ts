/** org-menu.test.ts: the organisation switcher in the user menu of a platform administrator (decision 333). */
import { describe, expect, it } from "vitest";
import { orgMenu, signInLabel } from "./org-menu";

describe("the organisation switcher", () => {
  it("lists each organisation as a button, marks where you are, and labels a test organisation", () => {
    const html = orgMenu(["mwf", "mwf-test"], "mwf");
    expect(html).toContain("Organisations");
    expect(html).toContain('data-org="_platform"'); // the button to the platform console
    expect(html).toContain("Platform settings");
    expect(html).toContain('data-action="switch-org" data-org="mwf-test"');
    expect(html).toContain('aria-current="true"'); // only the one you are in
    expect(html.match(/aria-current/g)?.length).toBe(1);
    expect(html).toContain("\u2713"); // the tick
    expect(html).toContain('<span class="pm-tag">test</span>');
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

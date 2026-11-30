/**
 * invite.test.ts
 *
 * What it does: shows the invitation for a newly added person (DECISIONS 370), with invented people.
 * Who calls it: vitest. Depends on: app/users/invite.ts.
 */
import { describe, expect, it } from "vitest";
import { inviteCardHtml, inviteText } from "./invite";

const who = { name: "Sample Person", email: "sample.person@example.org" };

describe("the invitation", () => {
  it("gives the sign-in address and the email, and never a password", () => {
    const t = inviteText(who, "https://app.example.org/app/");
    expect(t).toContain("https://app.example.org/app/");
    expect(t).toContain("sample.person@example.org");
    expect(t).toContain("temporary password separately");
  });
  it("says plainly that nothing was sent, and offers the administrator's own email program", () => {
    const html = inviteCardHtml(who, "https://app.example.org/app/");
    expect(html).toContain("No email has been sent.");
    expect(html).toContain('href="mailto:sample.person@example.org?subject=');
    expect(html).toContain('data-user="invite-copy"');
  });
  it("keeps a name with markup harmless", () => {
    expect(inviteCardHtml({ name: "<b>x</b>", email: "a@example.org" }, "l")).not.toContain("<b>x</b>");
  });
});

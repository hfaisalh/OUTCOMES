/**
 * photo-window.test.ts
 *
 * What it does: tests the Profile photo window, the shared round picture and the account menu's pictures and icons (DECISIONS 535), with invented names.
 * Who calls it: vitest. Depends on: photo-window.ts, app/shared/avatar.ts, app/org-menu.ts.
 */

import { describe, expect, it } from "vitest";
import { orgMenu } from "../org-menu";
import { avatar } from "../shared/avatar";
import { photoWindowHtml } from "./photo-window";

const PIC = "data:image/webp;base64,AAAA";

describe("the round picture", () => {
  it("shows the picture when there is one, and initials on a colour when there is none", () => {
    expect(avatar("Sample Supporter", PIC)).toBe(`<span class="av av-sm" aria-hidden="true"><img src="${PIC}" alt=""></span>`);
    expect(avatar("Sample Supporter", undefined, "md")).toMatch(/^<span class="av av-md av-t\d" aria-hidden="true">SS<\/span>$/);
  });
  it("never draws an address or markup it was handed as a picture", () => {
    expect(avatar("Sample", "https://example.org/x.png")).not.toContain("<img");
    expect(avatar("Sample", 'data:image/png;base64,AAAA" onerror="x')).not.toContain("<img");
    expect(avatar("<b>", undefined)).not.toContain("<b>");
  });
});

describe("the account menu", () => {
  it("puts a round picture beside each organisation: its mark, or its initials", () => {
    const html = orgMenu(["alpha", "beta-sandbox"], "alpha", true, {}, { alpha: PIC });
    expect(html).toContain(`<img src="${PIC}" alt="">`);
    expect(html).toMatch(/av-t\d" aria-hidden="true">BS</); // beta-sandbox has no mark
    expect(html).toContain('<span class="pm-tag">sandbox</span>');
  });
  it("gives the way to the platform console an icon", () => {
    expect(orgMenu(["alpha"], "alpha")).toMatch(/data-org="_platform"[^>]*><svg class="mi"/);
  });
});

describe("the Profile photo window", () => {
  const base = { name: "Sample Supporter", shown: "", changed: false, saving: false, error: "" };
  it("shows initials and offers to choose a picture when there is no photo; Save waits for a change", () => {
    const html = photoWindowHtml(base);
    expect(html).toContain("No photo: your initials are shown");
    expect(html).toContain("Choose a picture");
    expect(html).not.toContain('data-photo="remove"');
    expect(html).toContain('data-photo="save" disabled');
  });
  it("shows a chosen picture as not saved yet, with Remove and Save", () => {
    const html = photoWindowHtml({ ...base, shown: PIC, changed: true });
    expect(html).toContain("Not saved yet");
    expect(html).toContain('data-photo="remove"');
    expect(html).toContain('data-photo="save">Save photo');
  });
  it("says a refusal in the window", () => {
    expect(photoWindowHtml({ ...base, error: "The photo is too big." })).toContain('role="alert">The photo is too big.');
  });
});

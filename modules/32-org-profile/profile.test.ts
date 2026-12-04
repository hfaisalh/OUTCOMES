/**
 * profile.test.ts
 *
 * What it does: shows the rules of an organisation's profile (DECISIONS 452) with an invented organisation: what is needed, what is tidied, what is refused, and how the logo is kept or removed.
 * Who calls it: vitest.
 */
import { describe, expect, it } from "vitest";
import { cleanProfile, MAX_LOGO_CHARS, profileGaps } from "./profile";

const typed = { name: "  Sample   Relief  ", country: "United Kingdom", currency: "gbp" };
const LOGO = "data:image/png;base64,AAAA";

describe("an organisation's profile", () => {
  it("needs a name, a country and a three-letter currency, and tidies them", () => {
    expect(cleanProfile(typed)).toEqual({ name: "Sample Relief", profile: { country: "United Kingdom", currency: "GBP" } });
    expect(cleanProfile({ ...typed, name: "" })).toEqual({ error: "Give the organisation's name." });
    expect(cleanProfile({ ...typed, country: "" })).toEqual({ error: "Choose or type the country." });
    expect(cleanProfile({ ...typed, currency: "pounds" })).toEqual({ error: "The main currency is three letters, such as GBP." });
    expect(cleanProfile("nonsense")).toEqual({ error: "Give the organisation's name." });
  });
  it("keeps the optional details that were given and leaves out the empty ones", () => {
    const r = cleanProfile({ ...typed, legalName: "Sample Relief Trust", regNumber: "0000000", careEmail: "care@sample.example", carePhone: "", website: "sample.example" });
    expect(r).toEqual({ name: "Sample Relief", profile: { legalName: "Sample Relief Trust", regNumber: "0000000", country: "United Kingdom", currency: "GBP", careEmail: "care@sample.example", website: "https://sample.example" } });
  });
  it("keeps the CRM sites it takes as tidy codes, and nothing when none is typed (DECISIONS 500)", () => {
    const sitesOf = (sites: string) => { const r = cleanProfile({ ...typed, sites }); return "error" in r ? r.error : r.profile.sites; };
    expect([sitesOf("uk, us"), sitesOf("")]).toEqual(["GB, US", undefined]);
  });
  it("refuses an email or a website that does not look like one", () => {
    expect(cleanProfile({ ...typed, careEmail: "care at sample" })).toEqual({ error: "The donor care email does not look like an email address." });
    expect(cleanProfile({ ...typed, website: "nowhere" })).toEqual({ error: "The website does not look like a web address." });
  });
  it("keeps the saved logo when none is sent, replaces it when one is, and removes it when sent empty", () => {
    const logoOf = (input: object) => { const r = cleanProfile({ ...typed, ...input }, { logo: LOGO }); return "error" in r ? r.error : r.profile.logo; };
    expect(logoOf({})).toBe(LOGO);
    expect(logoOf({ logo: "data:image/webp;base64,BBBB" })).toBe("data:image/webp;base64,BBBB");
    expect(logoOf({ logo: "" })).toBeUndefined();
    expect(logoOf({ logo: "data:image/svg+xml;base64,AAAA" })).toBe("The logo must be a PNG, JPEG or WebP picture.");
    expect(logoOf({ logo: `data:image/png;base64,${"A".repeat(MAX_LOGO_CHARS)}` })).toBe("The logo is too big. Use a picture under 200 KB.");
  });
  it("says what is still missing, in the form's words", () => {
    expect(profileGaps("", undefined)).toEqual(["name", "country", "main currency"]);
    expect(profileGaps("Sample Relief", { country: "United Kingdom" })).toEqual(["main currency"]);
    expect(profileGaps("Sample Relief", { country: "United Kingdom", currency: "GBP" })).toEqual([]);
  });
});

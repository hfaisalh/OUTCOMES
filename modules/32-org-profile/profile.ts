/**
 * profile.ts
 *
 * What it does: an organisation's own profile (DECISIONS 452): the name people know it by, its legal name and registration number, its country and main currency, a logo, and how a donor reaches its donor care team.
 * It cleans what a person typed and says what is still missing.
 * Who calls it: modules/00-platform/outcomes/profile.ts (the save), app/setup/profile-card.ts (the form) and app/home/setup-steps-more.ts (the first step of the setup guide).
 * Depends on: nothing. Pure: no database and no screen, so it can be ported to another stack.
 *
 * Rules:
 * - Rule: the name, the country and the main currency are needed. Everything else can be left empty, so a new organisation is never stuck.
 * - Rule: a currency is three letters. An email has one @ and a dot after it. A website starts with https:// (added when left off).
 * - Rule: the logo is a small picture (PNG, JPEG or WebP) kept with the settings, at most about 200 KB. Not sent: the saved logo stays. Sent empty: it is removed.
 * - Rule (privacy): these are the organisation's public details. No person's own contact details belong here.
 */

// --- The shape ---
export interface OrgProfile {
  legalName?: string; // the name on its registration
  regNumber?: string; // its charity or company registration number
  country?: string; // where it is registered
  currency?: string; // the currency it mainly works in, three letters
  careEmail?: string; // the donor care team's address, shown to donors
  carePhone?: string; // the donor care team's phone, shown to donors
  website?: string;
  logo?: string; // a small picture as a data URL
}
export const MAX_LOGO_CHARS = 280_000; // about 200 KB once written as text
export const NEEDED = ["name", "country", "currency"] as const;
const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

// --- Cleaning what was typed ---
// Gives the name and the profile to save, or one error in words a person can act on.
export function cleanProfile(input: unknown, saved: OrgProfile = {}): { name: string; profile: OrgProfile } | { error: string } {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const name = text(b["name"], 80);
  if (name.length < 2) return { error: "Give the organisation's name." };
  const country = text(b["country"], 60);
  if (country === "") return { error: "Choose or type the country." };
  const currency = text(b["currency"], 10).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "The main currency is three letters, such as GBP." };
  const careEmail = text(b["careEmail"], 120);
  if (careEmail !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(careEmail)) return { error: "The donor care email does not look like an email address." };
  const typedSite = text(b["website"], 200).replace(/\s/g, "");
  const website = typedSite === "" ? "" : /^https?:\/\//i.test(typedSite) ? typedSite : `https://${typedSite}`;
  if (website !== "" && !/^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(website)) return { error: "The website does not look like a web address." };
  // Rule: the logo is only changed when it is sent.
  let logo = saved.logo ?? "";
  if (typeof b["logo"] === "string") {
    if (b["logo"] !== "" && !LOGO.test(b["logo"])) return { error: "The logo must be a PNG, JPEG or WebP picture." };
    if (b["logo"].length > MAX_LOGO_CHARS) return { error: "The logo is too big. Use a picture under 200 KB." };
    logo = b["logo"];
  }
  const all: Record<string, string> = { legalName: text(b["legalName"], 120), regNumber: text(b["regNumber"], 40), country, currency, careEmail, carePhone: text(b["carePhone"], 40), website, logo };
  // Empty fields are not kept, so the saved profile holds only what was given.
  return { name, profile: Object.fromEntries(Object.entries(all).filter(([, v]) => v !== "")) as OrgProfile };
}

// --- What is still missing ---
// The needed details not yet given, in the words of the form. Empty when the profile is complete.
export function profileGaps(name: string | undefined, p: OrgProfile | undefined): string[] {
  const out: string[] = [];
  if ((name ?? "").trim() === "") out.push("name");
  if ((p?.country ?? "") === "") out.push("country");
  if ((p?.currency ?? "") === "") out.push("main currency");
  return out;
}

/**
 * site-lock.ts
 *
 * What it does: the site lock (DECISIONS 500). One CRM holds the gifts of every country's website, and one connection can
 * send them all. An organisation says which sites it takes, and a line from any other site is left out and counted.
 * Who calls it: feed.ts (leaving a line out), modules/32-org-profile/profile.ts (cleaning what was typed),
 * modules/00-platform/pickup.ts (the count a person sees) and app/setup/profile-card.ts (the sites seen so far).
 * Depends on: nothing. Pure rule, no database, no UI.
 */

// --- The shape ---
// A site is the country code the feed gives a line: GB, US, NO, or a new site as the CRM writes it.
const SITE = /^[A-Z0-9]{2,12}$/;
export const MAX_SITES = 20;

// --- Cleaning what was typed ---
/**
 * Rule: sites are typed as codes separated by commas or spaces, in any case. "UK" is read as "GB", the code the feed uses.
 * A code that is not letters and digits is dropped. Nothing typed means no lock.
 */
export function cleanSites(typed: unknown): string[] {
  const parts = Array.isArray(typed) ? typed.map(String) : typeof typed === "string" ? typed.split(/[\s,;]+/) : [];
  const codes = parts.map((p) => p.trim().toUpperCase()).map((p) => (p === "UK" ? "GB" : p)).filter((p) => SITE.test(p));
  return [...new Set(codes)].slice(0, MAX_SITES);
}

// --- The lock ---
/**
 * Rule: with no list the organisation takes every site, as before the lock existed.
 * Rule: with a list, only a line whose site is on it is taken. A line that does not say its site is left out too:
 * a lock that lets the unknown through protects nothing.
 */
export function takesSite(sites: readonly string[] | undefined, site: string): boolean {
  if (!sites || sites.length === 0) return true;
  return sites.includes(site.trim().toUpperCase());
}

// --- What a person is told ---
/** One sentence for the pick-up's notices: how many lines were left out, by site. "" when none were. */
export function otherSitesNote(sites: readonly string[] | undefined, lineSites: readonly string[]): string {
  if (!sites || sites.length === 0) return "";
  const counts = new Map<string, number>();
  for (const s of lineSites) if (!takesSite(sites, s)) counts.set(s === "" ? "no site given" : s, (counts.get(s === "" ? "no site given" : s) ?? 0) + 1);
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return "";
  const by = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${n}`).join(", ");
  return `${total} line${total === 1 ? " was" : "s were"} left out because this organisation takes only ${sites.join(", ")} (${by}).`;
}

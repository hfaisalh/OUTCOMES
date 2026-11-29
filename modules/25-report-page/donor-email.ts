/**
 * donor-email.ts
 *
 * What it does: the rules for the donor's email address, which an organisation may choose to keep (DECISIONS 355, amending 43): read it from the feed, keep one for each donor, show it only masked, and forget it all when the organisation switches the setting off.
 * Who calls it: the pick-up (modules/00-platform/pickup.ts), the outbox request (modules/23-outbox/request.ts), the server's report handler (to email a code) and the tests. Depends on: nothing. Pure.
 * Data flow: feed rows and lines in; a map of donor ID to address out.
 *
 * Rules:
 * - Rule (privacy): an address is kept only when the organisation switched "Keep donor email" on. With it off, the pick-up never calls collectEmails, so an address in a feed or a file is dropped and never stored.
 * - Rule: one address for each donor (by the CRM donor ID), not one for each gift, and only for donors that have a gift needing feedback. A newer address replaces the older.
 * - Rule: an address is never shown in a list and never in full on a screen: staff who may change settings see the first letter and the domain, such as s***@example.org.
 * - Rule: switching the setting off removes every kept address at once.
 */

export const validEmail = (s: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 120;
export const normEmail = (s: unknown): string => (typeof s === "string" ? s.trim().toLowerCase() : "");

export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "";
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

// The addresses in a feed, for the donors whose lines will become work orders.
export function collectEmails(rows: Record<string, string>[], lines: { row: number; supporterId: string; needsFeedback: boolean }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of lines) {
    if (!l.needsFeedback || l.supporterId === "") continue;
    const e = normEmail(rows[l.row - 1]?.["supporter_email"]);
    if (validEmail(e)) out[l.supporterId] = e;
  }
  return out;
}

export const mergeEmails = (kept: Record<string, string> | undefined, fresh: Record<string, string>): { value: Record<string, string>; changed: boolean } => {
  const value = { ...(kept ?? {}), ...fresh };
  return { value, changed: Object.keys(fresh).some((k) => (kept ?? {})[k] !== fresh[k]) };
};

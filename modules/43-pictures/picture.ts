/**
 * picture.ts
 *
 * What it does: the rules of the small round pictures (DECISIONS 535): a person's profile photo and an organisation's mark (its logo, made small and square). Checks a picture that was sent, and gives the initials and the colour shown when there is none.
 * Who calls it: the server (the photo-set request in modules/00-platform/photo.ts, and the organisation profile in modules/32-org-profile/profile.ts), the screens (app/shared/avatar.ts) and the tests. Depends on: nothing. Pure: no database, no screen.
 *
 * Rules:
 * - Rule: a picture is a small square PNG, JPEG or WebP kept as text with the record, at most about 30 KB. The browser makes it small before it is sent; the server only checks it.
 * - Rule: with no picture, a circle shows up to two initials on a colour worked out from the name, so the same name always has the same colour.
 * - Rule (privacy): a profile photo is the person's own choice and is shown only to people signed in to the same organisation. It is never sent to a donor, a partner's report or a funder's report.
 */

export const MAX_PICTURE_CHARS = 40_000; // about 30 KB once written as text
export const PICTURE_SIZE = 128; // the side, in pixels, the browser makes a picture before sending it
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

// A picture that was sent: "" removes it. Gives the picture to keep, or one error in words.
export function cleanPicture(raw: unknown, what = "picture"): { value: string } | { error: string } {
  if (typeof raw !== "string") return { error: `Choose a ${what}.` };
  if (raw === "") return { value: "" };
  if (!PICTURE.test(raw)) return { error: `The ${what} must be a PNG, JPEG or WebP picture.` };
  if (raw.length > MAX_PICTURE_CHARS) return { error: `The ${what} is too big. Choose it again so it can be made smaller.` };
  return { value: raw };
}

// Up to two initials: the first letters of the first and last words. "mwf-rehearsal" gives MR, "sandbox" gives S.
export function initialsOf(name: string): string {
  const words = name.trim().split(/[\s\-_.]+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return "?";
  const first = [...(words[0] as string)][0] ?? "", last = words.length > 1 ? [...(words[words.length - 1] as string)][0] ?? "" : "";
  return (first + last).toUpperCase();
}

// One of eight calm colours, always the same for the same name.
export const TONES = 8;
export function toneOf(name: string): number {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 9973;
  return h % TONES;
}

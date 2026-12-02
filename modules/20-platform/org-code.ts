/**
 * org-code.ts
 *
 * What it does: makes the short code of a new organisation from its name (DECISIONS 448). The code is the key the organisation's records are stored under. It is a backend thing: nobody types it when making an organisation, and it is short whatever the length of the name.
 * Who calls it: the platform console's "Make an organisation" (modules/00-platform/signin-handler.ts) and a super partner's new organisation (modules/00-platform/super-handler.ts). Depends on: nothing. Pure: the name and the codes already taken in, a free code out.
 * Data flow: "Alpha Welfare Trust" in, "awt" out; if that is taken, "awt2", then "awt3".
 *
 * Rules:
 * - Rule: a code is a few characters of the name, never the whole name: one word gives its first four characters, two words the first two of each, three or more words their first letters (four words at most).
 * - Rule: a code is 2 to 30 lower-case letters and numbers. A name with no letter or number gives "org".
 * - Rule: a code is never used twice. A taken code gets the next free number after it.
 */

// --- The code a name gives, before checking it is free ---
export function codeFromName(name: string): string {
  const words = name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w !== "");
  if (words.length === 0) return "org";
  const code = words.length === 1 ? words[0]!.slice(0, 4) : words.length === 2 ? words[0]!.slice(0, 2) + words[1]!.slice(0, 2) : words.slice(0, 4).map((w) => w[0]).join("");
  return code.length >= 2 ? code : `${code}org`; // a one-letter name still makes a code of the allowed length
}

// --- A free code for a new organisation ---
export function orgCode(name: string, taken: readonly string[]): string {
  const base = codeFromName(name);
  let code = base;
  for (let n = 2; taken.includes(code); n++) code = `${base}${n}`;
  return code;
}

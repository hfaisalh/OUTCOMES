/**
 * look-alike.ts
 *
 * What it does: says whether a new name looks like one already saved, so a person is asked "is this the same one?" before a second
 * record is made for the same thing (DECISIONS 461). It never blocks: the person may answer "it is a different one" and save.
 * Who calls it: the request rules that save a partner, a project or a funder, and the screens that show the question.
 * Depends on: nothing. Pure: names in, the look-alikes and one message out. No database, no screen.
 *
 * Rules:
 * - Rule: names are compared ignoring capitals, accents, punctuation, spaces and small joining words (the, of, for, and, with...).
 * - Rule: two names look alike when (1) they are the same once spaces are taken out ("Al Khidmat", "Alkhidmat"),
 *   (2) every word of one is in the other ("Winter Kit", "Winter Kit with Blanket"), (3) one starts with the whole of the other
 *   ("Alkhidmat", "Alkhidmat Foundation"), or (4) they differ in one word only, by a slip of a letter or two ("Khidmat", "Khidmet").
 * - Rule: a short label is never a slip of the pen: "Partner A" and "Partner B", or "Home 1" and "Home 2", are different names.
 * - Rule: an exact copy is not a look-alike. The save rule of each record already refuses it in its own words.
 * - Rule: the question is asked for a new record and for a changed name only. A record saved again under its own name is not asked about.
 */

// --- Words ---

export const POSSIBLE_MATCH = "Possible match"; // every question starts with these words, so a screen can tell it from an error
export const isPossibleMatch = (message: string): boolean => message.startsWith(POSSIBLE_MATCH);

// Joining words that carry no meaning in a name.
const SMALL = new Set(["the", "of", "for", "and", "an", "in", "at", "to", "with", "plus", "including"]);
// Words most organisations carry, so they do not tell two organisations apart. Used for partners and funders.
export const ORG_WORDS: ReadonlySet<string> = new Set(["foundation", "trust", "charity", "charitable", "society", "organisation", "organization", "association", "ltd", "limited", "inc", "international"]);

const NONE: ReadonlySet<string> = new Set();

// The words of a name that carry its meaning. If nothing is left (a name made only of small words), every word counts.
export function words(name: string, ignore: ReadonlySet<string> = NONE): string[] {
  const all = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w !== "");
  const kept = all.filter((w) => !SMALL.has(w) && !ignore.has(w));
  return kept.length > 0 ? kept : all;
}

// --- The comparison ---

// How many single-letter changes turn one word into the other, counted only up to `max` (anything more returns max + 1).
function slips(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min((prev[j] as number) + 1, (row[j - 1] as number) + 1, (prev[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return Math.min(prev[b.length] as number, max + 1);
}

// Rule: a slip of the pen is one letter in a word of 5 or more, or two letters in a word of 10 or more. Words with a digit are labels, never slips.
function slipOf(a: string, b: string): boolean {
  const short = Math.min(a.length, b.length);
  if (short < 5 || /\d/.test(a + b)) return false;
  const max = short >= 10 ? 2 : 1;
  return slips(a, b, max) <= max;
}

// Rule: do two names look alike? See the four cases at the top of this file.
export function alike(a: string, b: string, ignore: ReadonlySet<string> = NONE): boolean {
  const wa = words(a, ignore), wb = words(b, ignore);
  if (wa.length === 0 || wb.length === 0) return false;
  const ka = wa.join(""), kb = wb.join("");
  if (ka === kb) return true; // (1) the same once spaces are out
  const [few, many] = wa.length <= wb.length ? [wa, wb] : [wb, wa];
  const extra = many.filter((w) => !few.includes(w));
  const labelsOnly = extra.every((w) => w.length === 1 || /^\d+$/.test(w)); // "Home" and "Home 2", or "Group" and "Group B", stay apart
  if (few.length < many.length && few.every((w) => many.includes(w)) && !labelsOnly) return true; // (2) every word of one is in the other
  const [shortKey, longKey] = ka.length <= kb.length ? [ka, kb] : [kb, ka];
  if (shortKey.length >= 6 && longKey.startsWith(shortKey) && !/^(\d+|.)$/.test(longKey.slice(shortKey.length))) return true; // (3) one starts with the other (a number or one letter added is a label)
  if (wa.length !== wb.length) return false;
  const differ = wa.map((w, i) => [w, wb[i] as string] as const).filter(([x, y]) => x !== y);
  return differ.length === 1 && slipOf(...(differ[0] as readonly [string, string])); // (4) one word differs by a slip
}

// --- What the save rules ask ---

export interface Named { id: string; name: string }
const sameName = (a: string, b: string): boolean => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The saved records a name looks like. `selfId` is the record being saved ("" for a new one): it is never its own look-alike, and
 * saving it again under the name it has asks nothing. An exact copy of another record's name returns none, since the save rule refuses it.
 */
export function lookAlikes<T extends Named>(name: string, saved: T[], selfId = "", ignore: ReadonlySet<string> = NONE): T[] {
  const others = saved.filter((r) => r.id !== selfId);
  const self = selfId === "" ? undefined : saved.find((r) => r.id === selfId);
  if (name.trim() === "" || (self && sameName(self.name, name)) || others.some((r) => sameName(r.name, name))) return [];
  return others.filter((r) => alike(name, r.name, ignore));
}

/**
 * The question to put to the person, or "" when the name looks like nothing saved. `noun` is the record in the organisation's words
 * ("partner", "project", "funder"). Up to three look-alikes are named.
 */
export function possibleMatch(noun: string, name: string, saved: Named[], selfId = "", ignore: ReadonlySet<string> = NONE): string {
  const found = lookAlikes(name, saved, selfId, ignore);
  if (found.length === 0) return "";
  const names = found.slice(0, 3).map((r) => `"${r.name}"`).join(", ") + (found.length > 3 ? ` and ${found.length - 3} more` : "");
  return `${POSSIBLE_MATCH}: ${names}. If this is a different ${noun}, choose Save as new.`;
}

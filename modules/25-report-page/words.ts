/**
 * words.ts
 *
 * What it does: makes the password that goes in a message with a report link (DECISIONS 355): three short words and four digits, such as maple-river-stone-4827. Easy to read out, easy to type on a phone, and nothing in it that can be mistaken for something else.
 * Who calls it: the server when it builds instructions, and the tests. Depends on: nothing. Pure: the random numbers are passed in, so a test can give its own.
 * Data flow: a source of random bytes in; the password out.
 *
 * Rules:
 * - Rule: the words are 256 short, common words with no look-alikes (no "l" next to "1", no "0" next to "o" in the digits), so one random byte picks one word with no bias.
 * - Rule: the digits are never 0 or 1, so they cannot be confused with the letters o and l.
 * - Rule: a password is a second lock, behind a link nobody can guess. It holds about 37 bits, which is plenty beside the limit of five wrong tries in fifteen minutes.
 */

export const WORDS: string[] = ("able acre aged also arch area atom aunt away axis baby back bake band bank barn base bath bead beam bean bear beef bell belt bend bird boat bold bolt bone book boot bowl brew bulb bush cake calm camp cane cape card care cart cave chef chin chip clay clip club coal coat cold cook cool cork corn cove crab crew crop cube cuff dale dame damp dare dark dash dawn deer desk dial dice dime dish dive dock dome door dove down drum duck dune dusk dust each earn east easy edge elm epic exit face fact fair fall farm fast fawn fern film fish flag flat flax flip foam fold folk fond food ford fork form fort frog fuel gain game gate gift glad glow goat gold gown grab gram grid grin grow gulf gust hair half hall hand harp hawk hay heal heap herb hill hint hold home hood hope horn hose hunt idea inch iron isle jade jazz jean joke jolly jump just keen kept kind king kite knee knot lace lake lamb lamp land lane lark lava lawn leaf lean lend lens lift lime line link lion list loaf loan lock loft lone loom lord luck lump lunch lure lynx made mail main malt mane maple mark mast math meal melt mesh mild mill mint mist moat moon moss moth much nail name navy neat nest nine noon nose note oak oat oval pace pack page pail palm park path peak pear pine plum rain reed rice road rose sand").split(" ").slice(0, 256);

// A byte source: Web Crypto in the browser and in Node.
export type RandomBytes = (n: number) => Uint8Array;
export const cryptoBytes: RandomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function newPassword(random: RandomBytes = cryptoBytes): string {
  const pick = random(3);
  const words = [...pick].map((b) => WORDS[b % WORDS.length] as string);
  let digits = "";
  while (digits.length < 4) for (const b of random(8)) if (digits.length < 4 && b < 240) digits += String(2 + (b % 8)); // 2 to 9, rejecting the top of the range so every digit is as likely as another
  return `${words.join("-")}-${digits}`;
}

/**
 * token.ts
 *
 * What it does: makes the unguessable token that goes into a report link (DECISIONS 352): 24 random bytes written as 32 characters of URL-safe text, so a link cannot be guessed and nobody can find another donor's report by changing a character.
 * Who calls it: the server and the demo when they build instructions. Depends on: the platform's random number source (the Web Crypto API, which browsers and Node both have). Not pure by nature, which is why build.ts takes it as an argument and the tests pass in their own.
 * Data flow: nothing in, a token out.
 *
 * Rule: a token is made once for an instruction and kept with it. It is never worked out from the gift or the donor, so knowing a gift tells you nothing about its link.
 */

export function randomToken(bytes = 24): string {
  const raw = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(raw);
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

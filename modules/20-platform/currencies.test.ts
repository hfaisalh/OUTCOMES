/**
 * currencies.test.ts
 *
 * What it does: examples of which currency codes are accepted and how typed text is tidied.
 * Who calls it: npm test. Depends on: currencies.ts.
 */

import { describe, expect, it } from "vitest";
import { CURRENCIES, isCurrency, tidyCurrency } from "./currencies.js";

describe("currencies", () => {
  it("accepts real codes and refuses three letters that are not a currency", () => {
    for (const c of ["GBP", "USD", "PKR", "NOK", "EUR"]) expect(isCurrency(c)).toBe(true);
    for (const c of ["XYZ", "UKP", "gbp", "", "POUND"]) expect(isCurrency(c)).toBe(false);
  });
  it("tidies what was typed: capitals, no spaces, and a full name gives its code", () => {
    expect(tidyCurrency(" pkr ")).toBe("PKR");
    expect(tidyCurrency("Euro")).toBe("EUR");
  });
  it("lists each code once", () => {
    expect(new Set(CURRENCIES.map(([c]) => c)).size).toBe(CURRENCIES.length);
  });
});

/**
 * picture.test.ts
 *
 * What it does: shows by example the rules of the small round pictures (DECISIONS 535).
 * Who calls it: `npx vitest run modules/43-pictures`. Depends on: picture.ts.
 */

import { describe, expect, it } from "vitest";
import { cleanPicture, initialsOf, MAX_PICTURE_CHARS, toneOf, TONES } from "./picture.js";

describe("a picture that was sent", () => {
  it("is a small PNG, JPEG or WebP, or empty to remove it", () => {
    expect(cleanPicture("data:image/webp;base64,AAAA")).toEqual({ value: "data:image/webp;base64,AAAA" });
    expect(cleanPicture("")).toEqual({ value: "" });
    expect(cleanPicture("data:image/svg+xml;base64,AAAA", "photo")).toEqual({ error: "The photo must be a PNG, JPEG or WebP picture." });
    expect(cleanPicture("https://example.org/me.png")).toHaveProperty("error");
    expect(cleanPicture(`data:image/png;base64,${"A".repeat(MAX_PICTURE_CHARS)}`)).toHaveProperty("error");
    expect(cleanPicture(undefined)).toEqual({ error: "Choose a picture." });
  });
});

describe("with no picture", () => {
  it("shows up to two initials, from a name or a short code", () => {
    expect(initialsOf("Sample Supporter")).toBe("SS");
    expect(initialsOf("Sample Relief Trust")).toBe("ST");
    expect(initialsOf("mwf-rehearsal")).toBe("MR");
    expect(initialsOf("sandbox")).toBe("S");
    expect(initialsOf("  ")).toBe("?");
    expect(initialsOf("عبد الله")).toBe("عا");
  });
  it("gives the same name the same colour every time", () => {
    expect(toneOf("Sample Relief")).toBe(toneOf(" sample relief "));
    expect(toneOf("Sample Relief")).toBeLessThan(TONES);
  });
});

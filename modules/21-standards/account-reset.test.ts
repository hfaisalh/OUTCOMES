/**
 * account-reset.test.ts
 *
 * What it does: tests the rule of a password reset made from a computer (DECISIONS 371) on invented accounts: only the password changes.
 * Who calls it: vitest. Depends on: scripts/lib/account-reset.mjs (kept here because the tests only run from modules/ and app/).
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script module with no types
import { withNewHash } from "../../scripts/lib/account-reset.mjs";

describe("a password reset from a computer", () => {
  const logins = [
    { email: "first@example.org", name: "First Person", role: "admin", hash: "old-a" },
    { email: "partner@example.org", name: "Partner Person", role: "partner", partnerId: "p1", active: false, lastSignIn: "2026-01-01T00:00:00.000Z", mustChange: true, hash: "old-b" },
  ];

  it("keeps the partner link, the switched-off state, the last sign-in and the order", () => {
    expect(withNewHash(logins, "partner@example.org", "new")).toEqual([
      logins[0],
      { email: "partner@example.org", name: "Partner Person", role: "partner", partnerId: "p1", active: false, lastSignIn: "2026-01-01T00:00:00.000Z", hash: "new" },
    ]);
  });
  it("leaves every other account as it was", () => {
    expect(withNewHash(logins, "first@example.org", "new")[1]).toBe(logins[1]);
  });
});

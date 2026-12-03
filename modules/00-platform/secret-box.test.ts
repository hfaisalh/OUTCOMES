/**
 * secret-box.test.ts
 *
 * What it does: shows a key being locked for the database and unlocked again (DECISIONS 468). Invented values only.
 * Who calls it: vitest. Depends on: secret-box.ts.
 */
import { describe, expect, it } from "vitest";
import { seal, unseal } from "./secret-box";

describe("a locked key", () => {
  const locked = seal("sample-key-0001", "the-servers-secret");
  it("does not show the key, and unlocks with the same secret", () => {
    expect(locked).not.toContain("sample-key-0001");
    expect(unseal(locked, "the-servers-secret")).toBe("sample-key-0001");
  });
  it("is different each time, so two organisations with one key do not look alike", () => {
    expect(seal("sample-key-0001", "the-servers-secret")).not.toBe(locked);
  });
  it("gives nothing with another secret, or when it was changed", () => {
    expect(unseal(locked, "another-secret")).toBe("");
    expect(unseal(locked.slice(0, -3) + "AAA", "the-servers-secret")).toBe("");
    expect(unseal("not-a-locked-value", "the-servers-secret")).toBe("");
  });
  it("cannot be made without a secret on the server", () => {
    expect(seal("sample-key-0001", "")).toBe("");
  });
});

/**
 * trouble.test.ts
 *
 * What it does: tests what the trouble bar says for each of the browser's signals (DECISIONS 543).
 * Who calls it: vitest. Depends on: app/shared/trouble.ts.
 */
import { describe, expect, it } from "vitest";
import { TROUBLE_WORDS, troubleOf } from "./trouble";

describe("the trouble bar", () => {
  it("says the person is offline, and stops saying it when the connection is back", () => {
    expect(troubleOf("", { kind: "offline" })).toBe("offline");
    expect(troubleOf("offline", { kind: "online" })).toBe("");
    expect(troubleOf("unreachable", { kind: "online" })).toBe("");
  });
  it("says the server could not be reached when a request failed and nobody handled it", () => {
    for (const message of ["TypeError Failed to fetch", "TypeError NetworkError when attempting to fetch resource.", "TypeError Load failed"]) expect(troubleOf("", { kind: "rejection", message }), message).toBe("unreachable");
    expect(troubleOf("offline", { kind: "rejection", message: "TypeError Failed to fetch" })).toBe("offline"); // already explained
  });
  it("says the page is broken only for an error in the product's own files", () => {
    expect(troubleOf("", { kind: "error", message: "Uncaught TypeError: x is not a function", ours: true })).toBe("broken");
    expect(troubleOf("", { kind: "error", message: "Uncaught TypeError: x is not a function", ours: false })).toBe(""); // a browser extension, or a script from another site
  });
  it("says nothing about signals that mean nothing to a person", () => {
    expect(troubleOf("", { kind: "error", message: "ResizeObserver loop completed with undelivered notifications.", ours: true })).toBe("");
    expect(troubleOf("", { kind: "error", message: "Script error.", ours: false })).toBe("");
    expect(troubleOf("", { kind: "rejection", message: "AbortError The user aborted a request." })).toBe("");
    expect(troubleOf("", { kind: "rejection", message: "Error Not allowed" })).toBe(""); // a refusal the screen already shows in its own place
  });
  it("keeps saying the page is broken until it is reloaded", () => {
    expect(troubleOf("broken", { kind: "online" })).toBe("broken");
    expect(troubleOf("broken", { kind: "offline" })).toBe("broken");
  });
  it("uses plain words that say what to do, and never the em dash", () => {
    for (const w of Object.values(TROUBLE_WORDS)) { expect(w).toMatch(/\.$/); expect(w).not.toContain("—"); expect(w.length).toBeLessThan(100); }
  });
});

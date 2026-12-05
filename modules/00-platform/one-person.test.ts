/**
 * one-person.test.ts
 *
 * What it does: shows one person using several organisations with one email and one password (DECISIONS 473). Invented people only.
 * Who calls it: vitest. Depends on: one-person.ts, logins.ts and the memory store.
 */
import { describe, expect, it } from "vitest";
import { addLogin, type Login } from "./logins";
import { alsoIn, knownHash, samePasswordIn } from "./one-person";
import { defaultConfig, memoryStore } from "./store";

const EMAIL = "ada@example.org", PASSWORD = "a-long-sample-password", OTHER = "another-long-password";
const account = (password: string, known?: string): Login => { const r = addLogin([], { email: EMAIL, name: "Ada Sample", role: "admin", password }, [], [], undefined, known); if ("error" in r) throw new Error(r.error); return r.value[0]!; };
async function world(by: Record<string, Login[]>) {
  const store = memoryStore();
  for (const [org, logins] of Object.entries(by)) await store.putConfig(org, { ...defaultConfig(), logins });
  return store;
}

describe("signing in", () => {
  it("finds every organisation the same email and password open", async () => {
    const first = account(PASSWORD);
    const store = await world({ alpha: [first], beta: [account(PASSWORD, first.hash)], gamma: [account(OTHER)], delta: [] });
    expect(await alsoIn(store, ["alpha", "beta", "gamma", "delta"], "alpha", EMAIL, PASSWORD)).toEqual(["beta"]);
  });
  it("does not give an organisation whose account has another password, although the email is the same", async () => {
    const store = await world({ alpha: [account(PASSWORD)], gamma: [account(OTHER)] });
    expect(await alsoIn(store, ["alpha", "gamma"], "alpha", EMAIL, PASSWORD)).toEqual([]);
  });
  it("leaves out an account that is switched off, and the platform's own place", async () => {
    const first = account(PASSWORD);
    const store = await world({ alpha: [first], beta: [{ ...account(PASSWORD, first.hash), active: false }], _platform: [account(PASSWORD, first.hash)] });
    expect(await alsoIn(store, ["alpha", "beta", "_platform"], "alpha", EMAIL, PASSWORD)).toEqual([]);
  });
});

describe("adding a person who already uses AMAL Platform", () => {
  it("asks for no password: the new account takes the one they have", async () => {
    const first = account(PASSWORD);
    const store = await world({ alpha: [first], beta: [] });
    const known = await knownHash(store, "  ADA@example.org ");
    expect(known).toBe(first.hash);
    const added = addLogin([], { email: EMAIL, name: "Ada Sample", role: "admin", password: "" }, [], [], undefined, known);
    expect("value" in added && added.value[0]!.hash).toBe(first.hash);
  });
  it("still needs a password for someone new, or for a person who has only a temporary one", async () => {
    const store = await world({ alpha: [{ ...account(PASSWORD), mustChange: true }] });
    expect(await knownHash(store, EMAIL)).toBeUndefined();
    expect(await knownHash(store, "new@example.org")).toBeUndefined();
    expect("error" in addLogin([], { email: "new@example.org", name: "New Person", role: "admin", password: "" }, [])).toBe(true);
  });
  it("never takes a platform administrator's password into an organisation", async () => {
    expect(await knownHash(await world({ _platform: [account(PASSWORD)] }), EMAIL)).toBeUndefined();
  });
});

describe("changing a password", () => {
  it("changes it in the other organisations the person signed in to, and nowhere else", async () => {
    const first = account(PASSWORD);
    const store = await world({ alpha: [first], beta: [account(PASSWORD, first.hash)], gamma: [account(OTHER)] });
    const gammaBefore = (await store.getConfig("gamma"))!.logins![0]!.hash;
    await samePasswordIn(store, ["alpha", "beta"], "alpha", EMAIL, "scrypt$new$hash");
    expect((await store.getConfig("beta"))!.logins![0]!.hash).toBe("scrypt$new$hash");
    expect((await store.getConfig("gamma"))!.logins![0]!.hash).toBe(gammaBefore);
  });
});

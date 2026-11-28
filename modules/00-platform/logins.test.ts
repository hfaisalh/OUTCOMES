/**
 * logins.test.ts
 *
 * What it does: tests the rules for managing an organisation's accounts (DECISIONS 338): changing a role, switching an account off and on, a temporary password, a person changing their own password, and always keeping one active administrator. Invented people.
 * Who calls it: vitest. Depends on: logins.ts.
 */
import { describe, expect, it } from "vitest";
import { changeOwnPassword, checkPassword, findLogin, hashPassword, isActive, publicOf, removeLoginSafely, resetPassword, setActive, updateLogin, type Login } from "./logins";

const person = (email: string, role: string, over: Partial<Login> = {}): Login => ({ email, name: email.split("@")[0] as string, role, hash: hashPassword("a-long-password-12"), ...over });
const list = (): Login[] => [person("ada@a.org", "admin"), person("ben@a.org", "agent"), person("pia@a.org", "partner", { partnerId: "p1" })];

describe("changing an account", () => {
  it("changes a role, and a partner account keeps its partner; a staff role has none", () => {
    const r = updateLogin(list(), "ben@a.org", { role: "manager" }, ["p1"]);
    expect("value" in r && r.value.find((l) => l.email === "ben@a.org")?.role).toBe("manager");
    const toPartner = updateLogin(list(), "ben@a.org", { role: "partner", partnerId: "p1" }, ["p1"]);
    expect("value" in toPartner && toPartner.value.find((l) => l.email === "ben@a.org")).toMatchObject({ role: "partner", partnerId: "p1" });
    const toStaff = updateLogin(list(), "pia@a.org", { role: "agent" }, ["p1"]);
    expect("value" in toStaff && toStaff.value.find((l) => l.email === "pia@a.org")?.partnerId).toBeUndefined();
  });
  it("refuses an unknown account, an unknown role, a partner that does not exist and an empty name", () => {
    expect("error" in updateLogin(list(), "no@a.org", { role: "agent" }, [])).toBe(true);
    expect("error" in updateLogin(list(), "ben@a.org", { role: "king" }, [])).toBe(true);
    expect("error" in updateLogin(list(), "ben@a.org", { role: "partner", partnerId: "zz" }, ["p1"])).toBe(true);
    expect("error" in updateLogin(list(), "ben@a.org", { name: "  " }, [])).toBe(true);
  });
});

describe("switching an account off and on", () => {
  it("a switched-off account cannot sign in, answers like a wrong password, and comes back when switched on", () => {
    const off = setActive(list(), "ben@a.org", false);
    if (!("value" in off)) throw new Error("expected a list");
    expect(findLogin(off.value, "ben@a.org", "a-long-password-12")).toBeUndefined();
    expect(isActive(off.value.find((l) => l.email === "ben@a.org") as Login)).toBe(false);
    const on = setActive(off.value, "ben@a.org", true);
    expect("value" in on && findLogin(on.value, "ben@a.org", "a-long-password-12")?.email).toBe("ben@a.org");
  });
  it("shows active, last sign-in and must-change to the page, never the hash", () => {
    const p = publicOf(person("x@a.org", "agent", { lastSignIn: "2026-11-28T10:00:00Z", mustChange: true }));
    expect(p).toMatchObject({ active: true, lastSignIn: "2026-11-28T10:00:00Z", mustChange: true });
    expect(JSON.stringify(p)).not.toContain("scrypt");
  });
});

describe("always one active administrator", () => {
  it("refuses to remove, switch off or demote the last one, and allows it when another remains", () => {
    expect("error" in removeLoginSafely(list(), "ada@a.org")).toBe(true);
    expect("error" in setActive(list(), "ada@a.org", false)).toBe(true);
    expect("error" in updateLogin(list(), "ada@a.org", { role: "manager" }, [])).toBe(true);
    const two = [...list(), person("eve@a.org", "admin")];
    expect("value" in removeLoginSafely(two, "ada@a.org")).toBe(true);
    expect("value" in setActive(two, "ada@a.org", false)).toBe(true);
  });
});

describe("passwords", () => {
  it("a temporary password needs 12 characters and must be changed", () => {
    expect("error" in resetPassword(list(), "ben@a.org", "short")).toBe(true);
    const r = resetPassword(list(), "ben@a.org", "a-new-temporary-pass");
    if (!("value" in r)) throw new Error("expected a list");
    const ben = r.value.find((l) => l.email === "ben@a.org") as Login;
    expect(ben.mustChange).toBe(true);
    expect(checkPassword("a-new-temporary-pass", ben.hash)).toBe(true);
  });
  it("a person changes their own with the current one, a different, long enough new one, and the mark goes", () => {
    const start = resetPassword(list(), "ben@a.org", "a-new-temporary-pass");
    if (!("value" in start)) throw new Error("expected a list");
    expect("error" in changeOwnPassword(start.value, "ben@a.org", "wrong-current-password", "a-brand-new-password")).toBe(true);
    expect("error" in changeOwnPassword(start.value, "ben@a.org", "a-new-temporary-pass", "a-new-temporary-pass")).toBe(true);
    expect("error" in changeOwnPassword(start.value, "ben@a.org", "a-new-temporary-pass", "short")).toBe(true);
    const done = changeOwnPassword(start.value, "ben@a.org", "a-new-temporary-pass", "a-brand-new-password");
    if (!("value" in done)) throw new Error("expected a list");
    const ben = done.value.find((l) => l.email === "ben@a.org") as Login;
    expect(ben.mustChange).toBeUndefined();
    expect(checkPassword("a-brand-new-password", ben.hash)).toBe(true);
  });
});

/**
 * report-page.test.ts
 *
 * What it does: tests the pure rules of the hosted report page (DECISIONS 355): the password words, the log and the lock, the emailed code, the donor email, and what staff can do to a link. Invented data only.
 * Who calls it: vitest. Depends on: the files of this module and the outbox fixture.
 */
import { setApproval } from "../23-outbox/approval";
import type { Outbox } from "../23-outbox/types";
import { describe, expect, it } from "vitest";
import { NOW, world } from "../23-outbox/fixture";
import { buildInstructions } from "../23-outbox/build";
import { applyOutboxRequest, type Outcome, type World } from "../23-outbox/request";
import { emptyOutbox } from "../23-outbox/types";
import { FULL_LIBRARY } from "../23-outbox/fixture";
import { addAccess, lockedFor, sameSecret, summaryOf } from "./access";
import { checkCode, issueCode, newCode } from "./codes";
import { collectEmails, maskEmail, mergeEmails, validEmail } from "./donor-email";
import { forgetPasswords, reissueLink, revokeLinks } from "./links";
import { publicInstruction, publicOutbox } from "./public";
import { emptyAccess, MAX_TRIES, WINDOW_MS } from "./types";
import { newPassword, WORDS } from "./words";

const at = (min: number): string => new Date(Date.parse(NOW) + min * 60_000).toISOString();
const bytes = (seed: number) => (n: number): Uint8Array => Uint8Array.from({ length: n }, (_, i) => (seed + i * 37) % 256);

describe("the password", () => {
  it("is three words and four digits from a list of 256 different words", () => {
    expect(new Set(WORDS).size).toBe(256);
    for (const seed of [1, 50, 99, 200]) expect(newPassword(bytes(seed))).toMatch(/^[a-z]+-[a-z]+-[a-z]+-[2-9]{4}$/);
  });
  it("is different each time it is made from real random bytes", () => {
    expect(new Set(Array.from({ length: 20 }, () => newPassword())).size).toBe(20);
  });
});

describe("the log and the lock", () => {
  it("locks after five wrong tries in fifteen minutes, even for the right password, and opens again after the window", () => {
    let a = emptyAccess();
    for (let m = 0; m < MAX_TRIES; m++) a = addAccess(a, "wrong", at(m));
    expect(lockedFor(a, Date.parse(at(MAX_TRIES)))).toBeGreaterThan(0);
    expect(lockedFor(a, Date.parse(at(MAX_TRIES)) + WINDOW_MS)).toBe(0);
  });
  it("four wrong tries do not lock, and a good open starts the count again", () => {
    let a = emptyAccess();
    for (let m = 0; m < 4; m++) a = addAccess(a, "wrong", at(m));
    expect(lockedFor(a, Date.parse(at(5)))).toBe(0);
    a = addAccess(addAccess(a, "opened", at(5)), "wrong", at(6));
    expect(lockedFor(a, Date.parse(at(7)))).toBe(0);
    expect(summaryOf(a)).toMatchObject({ opened: 1, lastOpenedAt: at(5), revoked: false });
  });
  it("trims the log but never the count of times opened", () => {
    let a = emptyAccess();
    for (let n = 0; n < 100; n++) a = addAccess(a, "opened", at(n));
    expect(a.log.length).toBe(60);
    expect(a.opened).toBe(100);
  });
  it("compares secrets without stopping at the first difference", () => {
    expect(sameSecret("abc", "abc")).toBe(true);
    expect(sameSecret("abc", "abd")).toBe(false);
    expect(sameSecret("abc", "abcd")).toBe(false);
  });
});

describe("the emailed code", () => {
  const hash = (c: string): string => `h${c.length}-${[...c].map((d) => String.fromCharCode(97 + Number(d))).join("")}`; // a stand-in that does not contain the code
  it("is six digits, works once, for ten minutes and five tries", () => {
    expect(newCode(bytes(7))).toMatch(/^\d{6}$/);
    const sent = issueCode(undefined, Date.parse(NOW), "123456", hash);
    expect(sent.code?.hash).toBe("h6-bcdefg");
    expect(JSON.stringify(sent)).not.toContain("123456");
    const wrong = checkCode(sent, Date.parse(NOW) + 1000, "000000", hash);
    expect(wrong.verdict).toBe("wrong");
    const late = checkCode(sent, Date.parse(NOW) + 11 * 60_000, "123456", hash);
    expect(late.verdict).toBe("expired");
    const good = checkCode(sent, Date.parse(NOW) + 1000, "123456", hash);
    expect(good.verdict).toBe("ok");
    expect(good.access.code).toBeUndefined();
    expect(checkCode(good.access, Date.parse(NOW) + 2000, "123456", hash).verdict).toBe("none");
    let a = sent;
    for (let n = 0; n < 5; n++) a = checkCode(a, Date.parse(NOW) + n, "999999", hash).access;
    expect(checkCode(a, Date.parse(NOW) + 9, "123456", hash).verdict).toBe("used-up");
  });
});

describe("the donor email", () => {
  it("is checked, normalised and shown only masked", () => {
    expect(validEmail("sam@example.org")).toBe(true);
    expect(validEmail("not an email")).toBe(false);
    expect(maskEmail("sam@example.org")).toBe("s***@example.org");
  });
  it("is read from the feed only for lines that need feedback, one for each donor", () => {
    const rows = [{ supporter_email: " Sam@Example.org " }, { supporter_email: "ignored@example.org" }, { supporter_email: "bad" }];
    const got = collectEmails(rows, [{ row: 1, supporterId: "D-1", needsFeedback: true }, { row: 2, supporterId: "D-2", needsFeedback: false }, { row: 3, supporterId: "D-3", needsFeedback: true }]);
    expect(got).toEqual({ "D-1": "sam@example.org" });
    expect(mergeEmails({ "D-1": "old@example.org" }, got)).toEqual({ value: { "D-1": "sam@example.org" }, changed: true });
  });
});

describe("a link in the outbox", () => {
  // A person approves what was built before it is downloaded (decision 514).
  const approveAll = (b: Outbox): Outbox => setApproval(b, b.records.map((i) => i.id), true, "Sam", NOW).value;
  const w = (over: Partial<World> = {}): World => ({ box: emptyOutbox(), gather: world(), library: FULL_LIBRARY.records, graceDays: 15, renewalDays: 60, orgName: "Sample Foundation", extras: [], newToken: (() => { let n = 0; return () => `tok${++n}tok${n}tok${n}`; })(), org: "demo", newPassword: () => "maple-river-stone-4827", hash: (p) => `h${p.length}:${[...p].reverse().join("")}`, ...over });
  const ok = (o: Outcome | null) => o as Exclude<Outcome, { error: string }>;
  const built = () => { const settings = ok(applyOutboxRequest(w(), { action: "obx-settings", baseUrl: "https://reports.example.org", givingUrl: "", organisation: "", protection: "password" }, "Sam", NOW)); return approveAll(ok(applyOutboxRequest(w({ box: settings.box }), { action: "obx-build" }, "Sam", NOW)).box); };

  it("carries the organisation in its link, a hash and a plain password, and says so in the message when the level is password", () => {
    const i = built().records[0]!;
    expect(i.reportLink).toMatch(/^https:\/\/reports\.example\.org\/r\/demo\/tok/);
    expect(i.access).toMatchObject({ passwordPlain: "maple-river-stone-4827", passwordHash: "h22:7284-enots-revir-elpam" });
    expect(i.flags["with_password"]).toBe(true);
    expect(i.mergeValues["report_password"]).toBe("maple-river-stone-4827");
  });
  it("has no password in the message at the code level, though one is kept as a fallback", () => {
    const box = approveAll(ok(applyOutboxRequest(w(), { action: "obx-build" }, "Sam", NOW)).box);
    expect(box.records[0]!.flags["with_password"]).toBe(false);
    expect(box.records[0]!.access?.passwordHash).not.toBe("");
  });
  it("forgets the plain password when the file is downloaded, and says so when it is asked for again", () => {
    const box = built();
    const first = ok(applyOutboxRequest(w({ box }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW));
    expect(first.file!.content).toContain("maple-river-stone-4827");
    expect(JSON.stringify(first.box)).not.toContain("maple-river-stone-4827");
    expect(first.box.records[0]!.access?.passwordHash).toBe("h22:7284-enots-revir-elpam");
    const again = ok(applyOutboxRequest(w({ box: first.box }), { action: "obx-export", format: "csv", mode: "fields", ids: [box.records[0]!.id] }, "Sam", NOW));
    expect(again.file!.content).not.toContain("maple-river-stone-4827");
    expect(again.note.problems!.join(" ")).toContain("no longer holds its password");
  });
  it("revokes a link and a donor's links, and keeps the record", () => {
    const box = built();
    const r = revokeLinks(box, (i) => i.donorId === box.records[0]!.donorId, NOW);
    expect(r.changed).toBeGreaterThan(0);
    expect(r.value.records.length).toBe(box.records.length);
    expect(r.value.records[0]!.access?.revokedAt).toBe(NOW);
    expect(revokeLinks(r.value, () => true, at(1)).changed).toBe(box.records.length - r.changed);
  });
  it("reissues with a new token and password, queues it again, and keeps the log and the count", () => {
    const box = built();
    const id = box.records[0]!.id;
    const opened = { ...box, records: box.records.map((i) => (i.id === id ? { ...i, status: "sent" as const, access: addAccess(i.access, "opened", at(1)) } : i)) };
    const r = reissueLink(opened, id, { token: "newtokennewtokennewtoken", password: "dark-lake-moon-2345", hash: "h2" }, "demo", at(2)) as { value: typeof box };
    const i = r.value.records.find((x) => x.id === id)!;
    expect(i.reportToken).toBe("newtokennewtokennewtoken");
    expect(i.reportLink).toBe("https://reports.example.org/r/demo/newtokennewtokennewtoken");
    expect(i.status).toBe("queued");
    expect(i.access).toMatchObject({ passwordHash: "h2", passwordPlain: "dark-lake-moon-2345", revokedAt: "", opened: 1, reissued: 1 });
    expect(i.mergeValues["report_link"]).toBe(i.reportLink);
    expect(reissueLink(box, "nope", { token: "x", password: "", hash: "" }, "demo", NOW)).toEqual({ error: "That message is not in the outbox." });
  });
  it("gives a staff screen no secret: no hash, no plain password, no code, no password in the values", () => {
    const i = { ...built().records[0]!, access: { ...addAccess(emptyAccess(), "opened", NOW), passwordHash: "scrypt$x$y", passwordPlain: "maple-river-stone-4827", code: { hash: "c", expiresAt: NOW, tries: 0 } } };
    const text = JSON.stringify(publicInstruction(i, "s***@example.org"));
    for (const secret of ["scrypt$x$y", "maple-river-stone-4827", "\"code\":"]) expect(text).not.toContain(secret);
    expect(publicInstruction(i).hasPassword).toBe(true);
    expect(JSON.stringify(publicOutbox({ ...emptyOutbox(), records: [i] }))).not.toContain("maple-river-stone-4827");
    expect(JSON.stringify(forgetPasswords({ ...emptyOutbox(), records: [i] }, [i.id]))).not.toContain("maple-river-stone-4827");
  });
  it("fills the email column of a download only when the organisation keeps donor email", () => {
    const box = built();
    const d = box.records[0]!.donorId;
    const off = ok(applyOutboxRequest(w({ box, emails: { [d]: "sam@example.org" } }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW));
    expect(off.file!.content).not.toContain("sam@example.org");
    const on = ok(applyOutboxRequest(w({ box: { ...box, settings: { ...box.settings, keepDonorEmail: true } }, emails: { [d]: "sam@example.org" } }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW));
    expect(on.file!.content).toContain("sam@example.org");
    expect(JSON.stringify(on.box)).not.toContain("sam@example.org");
  });
  it("builds without an organisation as before (the older link)", () => {
    const r = buildInstructions(world(), []);
    expect(r.fresh[0]!.reportLink).toMatch(/\/r\/token\d+$/);
  });
});

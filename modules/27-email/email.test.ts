/**
 * email.test.ts
 *
 * What it does: tests and shows how the mail server settings are checked, how a message is planned and sent, and how the code email is made (DECISIONS 357). Invented addresses only.
 * Who calls it: vitest. Depends on: check.ts, plan.ts, code-mail.ts and the host's mailer (modules/00-platform/mailer.ts).
 */
import { describe, expect, it } from "vitest";
import { smtpMailerFor } from "../00-platform/mailer";
import { cleanEmailSettings } from "./check";
import { codeFrom, codeMessage, makeCodeSender } from "./code-mail";
import { sendPlanned, type Planned } from "./plan";
import type { MailMessage, Mailer } from "./types";

describe("the settings", () => {
  const ok = { enabled: true, provider: "smtp", host: "smtp.example.org", port: 465, secure: true, username: "mailer", secretName: "EMAIL_PASSWORD" };
  it("accepts a good set and keeps what the request does not mention", () => {
    expect(cleanEmailSettings(ok)).toMatchObject({ value: ok });
    expect(cleanEmailSettings({ enabled: false }, ok as never)).toMatchObject({ value: { ...ok, enabled: false } });
  });
  it("refuses a bad port, a web address, another secret's name and sending on with nothing filled in", () => {
    for (const bad of [{ ...ok, port: 0 }, { ...ok, host: "https://x.org" }, { ...ok, secretName: "SESSION_SECRET" }, { ...ok, host: "" }, { ...ok, username: "" }]) expect(cleanEmailSettings(bad)).toHaveProperty("error");
  });
});

describe("the host's mailer", () => {
  const cfg = { email: { enabled: true, host: "smtp.example.org", port: 587, secure: false, username: "mailer", secretName: "EMAIL_PASSWORD" } } as never;
  it("exists only when sending is on and the password is on the host", () => {
    expect(smtpMailerFor(cfg, {})).toBeNull();
    expect(smtpMailerFor(cfg, { EMAIL_PASSWORD: "x" })).not.toBeNull();
    expect(smtpMailerFor({ email: { ...(cfg as { email: object }).email, enabled: false } } as never, { EMAIL_PASSWORD: "x" })).toBeNull();
    expect(smtpMailerFor({ email: { ...(cfg as { email: object }).email, secretName: "DATABASE_URL" } } as never, { DATABASE_URL: "x" })).toBeNull();
  });
});

describe("sending a plan", () => {
  const msg = (to: string): MailMessage => ({ from: "a@example.org", to, replyTo: "", subject: "s", html: "<p>h</p>", text: "h" });
  it("sends in a batch, reports each, never puts an address in a note, and says what is left", async () => {
    const mailer: Mailer = { async send(m) { return m.to === "bad@example.org" ? { ok: false, error: "rejected bad@example.org" } : { ok: true }; } };
    const plan: Planned[] = [{ id: "1", message: msg("bad@example.org") }, { id: "2", message: msg("ok@example.org") }, { id: "3", problem: "no rule" }, ...Array.from({ length: 20 }, (_, n) => ({ id: `x${n}`, message: msg("ok@example.org") }))];
    const r = await sendPlanned(mailer, plan);
    expect(r.sent).toHaveLength(15);
    expect(r.sent[0]).toEqual({ id: "1", ok: false, note: "Not sent: rejected (address)" });
    expect(r.left.filter((p) => p.message)).toHaveLength(7);
    expect(r.left.filter((p) => p.problem)).toHaveLength(1);
  });
  it("treats a thrown error as a failure", async () => {
    const r = await sendPlanned({ async send() { throw new Error("boom"); } }, [{ id: "1", message: msg("a@example.org") }]);
    expect(r.sent[0]).toMatchObject({ ok: false, note: "Not sent: boom" });
  });
});

describe("the code email", () => {
  const box = { senders: [{ id: "a", label: "R", name: "Sample Foundation", address: "r@example.org", confirmed: true }, { id: "b", label: "O", name: "", address: "o@example.org", confirmed: false }], rules: [] };
  it("comes from the first confirmed sender when no rule fits, and is not made with none", () => {
    expect(codeFrom(box)).toEqual({ from: "Sample Foundation <r@example.org>", replyTo: "" });
    expect(codeFrom({ senders: [box.senders[1]!], rules: [] })).toBeNull();
    expect(makeCodeSender({ async send() { return { ok: true }; } }, { senders: [], rules: [] })).toBeNull();
  });
  it("carries the code, escaped, and its sender reports whether it went out", async () => {
    expect(codeMessage("a@example.org", "", "d@example.org", "123456", "Sample <b>").html).toContain("Sample &lt;b&gt;");
    const sent: MailMessage[] = [];
    const s = makeCodeSender({ async send(m) { sent.push(m); return { ok: true }; } }, box)!;
    expect(await s.send("d@example.org", "123456", "Sample Foundation")).toBe(true);
    expect(sent[0]!.text).toContain("123456");
    expect(await makeCodeSender({ async send() { return { ok: false, error: "x" }; } }, box)!.send("d@example.org", "1", "S")).toBe(false);
  });
});

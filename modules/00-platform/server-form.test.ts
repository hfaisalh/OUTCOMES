/**
 * server-form.test.ts
 *
 * What it does: checks the server wrapper (api/_server.ts) reads a plain HTML form post, which is how the sign-in form arrives, and answers with a redirect. Uses a fake request, no network. There is no passphrase sign-in (DECISIONS 334): this is the email and password form.
 */

import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { node } from "../../api/_server";
import { handleSignIn } from "./signin-handler";

const saved = { ...process.env };
beforeEach(() => {
  process.env["LAUNCH_SECRET"] = "l";
  process.env["SESSION_SECRET"] = "s";
  delete process.env["DATABASE_URL"];
});
afterEach(() => Object.assign(process.env, saved));

async function post(body: string, type: string) {
  const req = Object.assign(Readable.from([Buffer.from(body)]), { method: "POST", url: "/api/owner-login", headers: { "content-type": type } });
  const headers: Record<string, string> = {};
  let out = "";
  const res = { statusCode: 0, setHeader: (k: string, v: string) => (headers[k.toLowerCase()] = v), end: (s?: string) => (out = s ?? "") };
  await node(handleSignIn)(req as never, res as never);
  return { status: res.statusCode, headers, out };
}

describe("sign-in form post through the server wrapper", () => {
  it("redirects back with a wrong-login flag and no cookie for an email and password that match no account", async () => {
    const r = await post("email=nobody%40example.org&password=not-a-real-password", "application/x-www-form-urlencoded");
    expect([r.status, r.headers["location"], r.headers["set-cookie"]]).toEqual([302, "/app/?signin=wrong-login", undefined]);
  });
  it("still reads JSON", async () => {
    const r = await post(JSON.stringify({ email: "nobody@example.org", password: "not-a-real-password" }), "application/json");
    expect(r.status).toBe(401);
  });
  it("has no passphrase sign-in: a passphrase post is not known", async () => {
    const r = await post(JSON.stringify({ passphrase: "anything at all" }), "application/json");
    expect(r.status).toBe(400);
  });
});

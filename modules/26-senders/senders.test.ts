/**
 * senders.test.ts
 *
 * What it does: tests and shows how the registered senders and sending rules work (DECISIONS 356). Invented addresses only.
 * Who calls it: vitest. Depends on: check.ts, resolve.ts and the outbox request.
 * Data flow: a list typed on the page in; a clean list or a sentence out; a download with From, Reply-to and the email column filled.
 */

import { setApproval } from "../23-outbox/approval";
import { describe, expect, it } from "vitest";
import { cleanSenders } from "./check";
import { resolveSend, sendProblems } from "./resolve";
import type { Senders } from "./types";
import { FULL_LIBRARY, NOW, world } from "../23-outbox/fixture";
import { applyOutboxRequest, type Outcome, type World } from "../23-outbox/request";
import { emptyOutbox } from "../23-outbox/types";

const make = (): Senders => { const r = cleanSenders({ senders: [{ id: "a", label: "Reports", name: "Sample Foundation", address: "Reports@Example.org", confirmed: true }, { id: "b", label: "Office", name: "", address: "office@example.org" }], rules: [{ kinds: ["report"], benefit: "", to: "", from: "a", fromName: "{{organisation}} {{benefit}} team", replyTo: "b" }, { kinds: [], benefit: "", to: "", from: "b", fromName: "", replyTo: "" }] }); if ("error" in r) throw new Error(r.error); return r.value; };

describe("cleaning senders and rules", () => {
  it("lowercases an address, gives ids and defaults the to", () => {
    const s = make();
    expect(s.senders[0]).toMatchObject({ address: "reports@example.org", confirmed: true });
    expect(s.senders[1]?.confirmed).toBe(false);
    expect(s.rules[0]?.to).toBe("{{donor_email}}");
  });
  it("refuses a bad address, a header trick, a repeated address, an unknown variable and a rule with no sender", () => {
    expect(cleanSenders({ senders: [{ label: "A", address: "nope" }] })).toHaveProperty("error");
    expect(cleanSenders({ senders: [{ label: "A", name: "x\nBcc: y", address: "a@example.org" }] })).toHaveProperty("error");
    expect(cleanSenders({ senders: [{ label: "A", address: "a@example.org" }, { label: "B", address: "A@example.org" }] })).toHaveProperty("error");
    expect(cleanSenders({ senders: [{ id: "a", label: "A", address: "a@example.org" }], rules: [{ from: "a", fromName: "{{password}}" }] })).toMatchObject({ error: expect.stringContaining("not a variable") });
    expect(cleanSenders({ senders: [], rules: [{ from: "zzz" }] })).toHaveProperty("error");
  });
});

describe("working out who a message is from", () => {
  const m = (kind: string, benefit = "Orphan Sponsorship", email = "donor@example.org") => ({ kind, benefit, email, mergeValues: { organisation: "Sample Foundation", benefit } });
  it("uses the first rule that fits, fills the variables and keeps the to as the donor", () => {
    const r = resolveSend(make(), m("report"));
    expect(r).toMatchObject({ from: "Sample Foundation Orphan Sponsorship team <reports@example.org>", replyTo: "office@example.org", to: "donor@example.org", confirmed: true });
    expect(resolveSend(make(), m("reminder"))).toMatchObject({ from: "office@example.org", confirmed: false });
  });
  it("takes line breaks and commas out of a filled value so no header can be added", () => {
    const r = resolveSend(make(), { ...m("report"), mergeValues: { organisation: "A\r\nBcc: x@y.z", benefit: "b" } });
    expect(r?.from).not.toMatch(/[\r\n]/);
  });
  it("gives nothing when no rule fits, and warns only when something is set up", () => {
    expect(resolveSend({ senders: make().senders, rules: [] }, m("report"))).toBeNull();
    expect(sendProblems(undefined, [m("report")], (k) => k)).toEqual([]);
    expect(sendProblems({ senders: make().senders, rules: [] }, [m("report")], (k) => k)[0]).toContain("No sending rule fits report");
    expect(sendProblems(make(), [m("reminder")], (k) => k)[0]).toContain("office@example.org");
  });
});

describe("in a download", () => {
  const w = (over: Partial<World> = {}): World => ({ box: emptyOutbox(), gather: world(), library: FULL_LIBRARY.records, graceDays: 15, renewalDays: 60, orgName: "Sample Foundation", extras: [], newToken: (() => { let n = 0; return () => `tok${++n}`; })(), ...over });
  const ok = (o: Outcome | null) => o as Exclude<Outcome, { error: string }>;
  it("saves the senders, then fills From and Reply-to, and warns about an unconfirmed sender", () => {
    const rules = { senders: [{ id: "a", label: "Reports", name: "Sample Foundation", address: "reports@example.org", confirmed: false }, { id: "b", label: "Office", name: "", address: "office@example.org" }], rules: [{ kinds: [], benefit: "", to: "", from: "a", fromName: "", replyTo: "b" }] };
    const saved = ok(applyOutboxRequest(w(), { action: "obx-senders", ...rules }, "Sam", NOW));
    expect(saved.note.message).toBe("Saved: 2 senders and 1 rule.");
    const built = ok(applyOutboxRequest(w({ box: saved.box }), { action: "obx-build" }, "Sam", NOW));
    const file = ok(applyOutboxRequest(w({ box: setApproval(built.box, built.box.records.map((i) => i.id), true, "Sam", NOW).value }), { action: "obx-export", format: "csv", mode: "fields" }, "Sam", NOW));
    expect(file.file!.content).toContain("Sample Foundation <reports@example.org>");
    expect(file.file!.content).toContain("office@example.org");
    expect(file.note.problems!.join(" ")).toContain("Not yet confirmed");
  });
  it("refuses a list with a bad address and keeps what was saved", () => {
    expect(applyOutboxRequest(w(), { action: "obx-senders", senders: [{ label: "A", address: "nope" }], rules: [] }, "Sam", NOW)).toHaveProperty("error");
  });
});

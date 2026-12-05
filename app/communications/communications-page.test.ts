/**
 * communications-page.test.ts
 *
 * What it does: tests the Communications page (DECISIONS 352): the empty state and the plain statement that sending from OUTCOMES is off until the mail server is set up, the tiles, the list and how a donor's name is escaped, choosing messages, the open message with its sandboxed preview, a message whose template is gone, and every note and refusal said in words. Invented data only.
 * Who calls it: vitest. Depends on: communications-page.ts, communications-ui.ts and the invented organisation in modules/23-outbox/fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { buildInstructions } from "../../modules/23-outbox/build";
import { setApproval } from "../../modules/23-outbox/approval";
import { FULL_LIBRARY, world } from "../../modules/23-outbox/fixture";
import { addInstructions } from "../../modules/23-outbox/outbox";
import { emptyOutbox, type Instruction, type Outbox } from "../../modules/23-outbox/types";
import { communicationsPage } from "./communications-page";
import { newObxUi, tidyUi, type ObxUi } from "./communications-ui";

const made = buildInstructions(world({ behind: { "sub:601": 3 } }), []).fresh;
const box = (records: Instruction[] = made): Outbox => addInstructions(emptyOutbox(), records, "2026-11-29T09:00:00.000Z").value;
const approvedBox = (): Outbox => setApproval(box(), made.map((i) => i.id), true, "Sam", "2026-11-29T09:05:00.000Z").value;
const page = (b: Outbox, ui: ObxUi = newObxUi(), library = FULL_LIBRARY) => communicationsPage({ outbox: b, templates: library } as never, ui);

describe("an empty outbox", () => {
  it("says there is nothing yet, what to do, and that AMAL Platform sends nothing itself", () => {
    const h = page(emptyOutbox());
    expect(h).toContain("No messages yet");
    expect(h).toContain("Sending from AMAL Platform is off");
    expect(h).toMatch(/data-key="send" disabled/);
    expect(h).toMatch(/data-obx="download" disabled/);
    expect(h).toContain("Build today&#39;s instructions".replace("&#39;", "'"));
  });
});

describe("with messages", () => {
  it("counts each status, lists a row for each message and says every status in words", () => {
    const h = page(box());
    for (const label of ["Created", "Exported", "Sent", "Failed"]) expect(h).toContain(`<span>${label}</span>`);
    expect(h).toContain(`<b>${made.length}</b><span>Created</span>`);
    expect(h.match(/data-obx="open"/g)).toHaveLength(made.length);
    expect(h).toContain("Progress report");
    expect(h).toContain("Payment reminder");
    expect(h).toContain(">To approve</span></td>"); // a message that waits says whether it is approved (decision 514)
  });

  it("escapes a donor's name", () => {
    const evil = box(made.map((i) => ({ ...i, donorName: "<img src=x onerror=alert(1)>" })));
    const h = page(evil);
    expect(h).not.toContain("<img src=x");
    expect(h).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("filters by the status a person looks at, and says when there are none of it", () => {
    expect(page(box(), { ...newObxUi(), filter: "sent" })).toContain("No sent messages.");
    const sent = box(made.map((i, n) => (n === 0 ? { ...i, status: "sent" as const } : i)));
    const h = page(sent, { ...newObxUi(), filter: "sent" });
    expect(h.match(/data-obx="open"/g)).toHaveLength(1);
    expect(h).toContain('aria-pressed="true"');
  });

  it("offers Download chosen and the mark buttons only once some are chosen", () => {
    expect(page(box())).toContain("Download all approved (0)"); // nothing leaves until a person approves it (decision 514)
    expect(page(approvedBox())).toContain(`Download all approved (${made.length})`);
    const h = page(approvedBox(), { ...newObxUi(), picked: [made[0]!.id] });
    expect(h).toContain("Download chosen (1)");
    expect(h).toMatch(/data-obx="mark-chosen" data-status="sent">/);
    expect(h).toContain(" checked ");
  });
});

describe("the open message", () => {
  it("shows its facts and the email in a frame that allows nothing", () => {
    const h = page(box(), { ...newObxUi(), open: made[0]!.id });
    expect(h).toContain('id="obx-detail"');
    expect(h).toMatch(/<iframe[^>]*sandbox=""/);
    expect(h).toContain("Sample Supporter A");
    expect(h).toContain("Mark as sent");
    expect(h).toContain('data-obx="remove-one"'); // queued: it can be removed
  });

  it("offers no Remove for one that was downloaded, and says when its template is gone", () => {
    const exported = box(made.map((i) => ({ ...i, status: "exported" as const })));
    const h = page(exported, { ...newObxUi(), open: made[0]!.id }, { ...FULL_LIBRARY, records: [] });
    expect(h).not.toContain('data-obx="remove-one"');
    expect(h).toContain("is not in your templates any more");
    expect(h).not.toContain("<iframe");
  });

  it("is dropped from the page memory once the message is gone", () => {
    const ui = { ...newObxUi(), open: "gone", picked: ["gone", made[0]!.id] };
    tidyUi(ui, box().records);
    expect(ui.open).toBe("");
    expect(ui.picked).toEqual([made[0]!.id]);
  });
});

describe("notes and refusals", () => {
  it("says a refusal, what could not be made and why, the IDs not matched and what a download could not finish", () => {
    const h = page(emptyOutbox(), { ...newObxUi(), error: "There is nothing waiting to download.", note: "2 updated.", skipped: [{ kind: "released", giftKey: "sub:601", why: "Load the full set on the Templates page." }], unknown: ["NOPE", "X"], problems: ["report:sub:601:1: its template is not in your templates any more."] });
    expect(h).toContain("Not done:");
    expect(h).toContain("There is nothing waiting to download.");
    expect(h).toContain("2 updated.");
    expect(h).toContain("Could not make 1");
    expect(h).toContain("Load the full set");
    expect(h).toContain("2 IDs in the file are not in the outbox");
    expect(h).toContain("The file is made, with this to look at");
  });

  it("holds the page addresses in fields with labels", () => {
    const h = communicationsPage({ outbox: { ...emptyOutbox(), settings: { baseUrl: "https://reports.example.org", givingUrl: "", organisation: "Sample Foundation" } }, templates: FULL_LIBRARY } as never, newObxUi());
    expect(h).toContain('value="https://reports.example.org"');
    expect(h).toContain("Report page address");
    expect(h).toContain('data-obx="save-settings"');
  });
});

describe("the report page of a message (DECISIONS 355)", () => {
  const withAccess = (access: Instruction["access"]): Outbox => box(made.map((i, n) => (n === 0 ? { ...i, access } : i)));
  const open = (b: Outbox, ui: Partial<ObxUi> = {}): string => page(b, { ...newObxUi(), open: b.records[0]!.id, ...ui });

  it("says how often it was opened and the latest tries in words, and shows no secret", () => {
    const h = open(withAccess({ passwordHash: "scrypt$a$b", passwordPlain: "maple-river-stone-4827", revokedAt: "", log: [{ at: "2026-11-29T09:00:00.000Z", outcome: "wrong" }, { at: "2026-11-29T09:05:00.000Z", outcome: "opened" }], opened: 2, lastOpenedAt: "2026-11-29T09:05:00.000Z", reissued: 0 }));
    expect(h).toContain("Opened 2 times, last");
    expect(h).toContain("Wrong password or code");
    expect(h).toContain("Opened</li>");
    expect(h).not.toMatch(/scrypt|maple-river/);
  });
  it("says when a link is switched off and does not offer to switch it off again", () => {
    const h = open(withAccess({ passwordHash: "", passwordPlain: "", revokedAt: "2026-11-29T10:00:00.000Z", log: [], opened: 0, lastOpenedAt: "", reissued: 0 }));
    expect(h).toContain("Switched off");
    expect(h).toMatch(/data-key="revoke:[^"]*" disabled/);
  });
  it("asks for a second press before it switches a link off, makes a new one or switches off a donor's links", () => {
    const b = box();
    const id = b.records[0]!.id;
    expect(open(b)).toMatch(/data-obx="ask" data-key="revoke:/);
    expect(open(b)).not.toContain('data-obx="revoke-one"');
    expect(open(b, { confirm: `revoke:${id}` })).toContain('data-obx="revoke-one"');
    expect(open(b, { confirm: `reissue:${id}` })).toContain('data-obx="reissue-one"');
    expect(open(b, { confirm: `donor:${b.records[0]!.donorId}` })).toContain('data-obx="revoke-donor"');
  });
  it("shows the donor's email only masked, or says it is not kept", () => {
    const b = box(made.map((i, n) => (n === 0 ? ({ ...i, emailMask: "s***@example.org" } as Instruction) : i)));
    expect(open(b)).toContain("s***@example.org");
    expect(open(box())).toContain("not kept");
  });
  it("says plainly when codes by email are not switched on, and offers both levels and the email setting", () => {
    const h = page({ ...box(), host: { codesByEmail: false } });
    expect(h).toContain("Sending codes by email is not ready");
    expect(h).toContain("A password in the message");
    expect(h).toContain("Keep the donor&#39;s email address in AMAL Platform".replace("&#39;", "'"));
    expect(page({ ...box(), host: { codesByEmail: true } })).not.toContain("Sending codes by email is not ready");
  });
});

describe("sending by email (DECISIONS 357)", () => {
  it("turns Send on only when the host says it is ready, and never asks for the password", () => {
    const off = page({ ...box(), records: [{ ...box().records[0]! }], host: { codesByEmail: false, ready: false, secretFound: false } } as never);
    expect(off).toMatch(/data-key="send" disabled/);
    expect(off).toContain("Email sending");
    expect(off).not.toMatch(/type="password"/);
    expect(off).toContain("EMAIL_PASSWORD");
    const on = page({ ...box(), host: { codesByEmail: true, ready: true, secretFound: true } } as never);
    expect(on).toContain("Ready: messages can be sent by email.");
  });
});

describe("approving before anything leaves (decision 514)", () => {
  it("counts what waits in its own tile, and filters the list to it", () => {
    expect(page(box())).toMatch(new RegExp(`data-s="approval" aria-pressed="false"><b>${made.length}</b><span>To approve</span>`));
    expect(page(approvedBox(), { ...newObxUi(), filter: "approval" })).toContain("Nothing waits for approval.");
  });
  it("offers Approve chosen with the number that can be approved, and nothing to send or download until then", () => {
    const none = page(box());
    expect(none).toMatch(/data-obx="approve-chosen" disabled>Approve chosen \(0\)/);
    expect(none).toContain(`${made.length} wait for approval.`);
    const picked = page(box(), { ...newObxUi(), picked: made.map((i) => i.id) });
    expect(picked).toContain(`data-obx="approve-chosen">Approve chosen (${made.length})`);
    expect(picked).toMatch(/data-obx="download" disabled>Download chosen \(0\)/);
    expect(picked).toMatch(/data-obx-pickall="1" checked/); // the box in the heading is ticked when every message shown is
  });
  it("shows an approved message as Approved, with who approved it, and offers to withdraw", () => {
    const h = page(approvedBox(), { ...newObxUi(), picked: [made[0]!.id], open: made[0]!.id });
    expect(h).toContain(">Approved</span></td>");
    expect(h).toContain('title="Approved by Sam.');
    expect(h).toContain('data-obx="withdraw-chosen">Withdraw approval (1)');
    expect(h).toContain('data-obx="approve-one" data-off="1"');
    expect(h).toContain("<dt>Approved</dt><dd>Sam, 29/11/26 09:05</dd>");
  });
});

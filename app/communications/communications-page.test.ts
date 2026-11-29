/**
 * communications-page.test.ts
 *
 * What it does: tests the Communications page (DECISIONS 352): the empty state and the plain statement that OUTCOMES sends nothing itself, the tiles, the list and how a donor's name is escaped, choosing messages, the open message with its sandboxed preview, a message whose template is gone, and every note and refusal said in words. Invented data only.
 * Who calls it: vitest. Depends on: communications-page.ts, communications-ui.ts and the invented organisation in modules/23-outbox/fixture.ts.
 */
import { describe, expect, it } from "vitest";
import { buildInstructions } from "../../modules/23-outbox/build";
import { FULL_LIBRARY, world } from "../../modules/23-outbox/fixture";
import { addInstructions } from "../../modules/23-outbox/outbox";
import { emptyOutbox, type Instruction, type Outbox } from "../../modules/23-outbox/types";
import { communicationsPage } from "./communications-page";
import { newObxUi, tidyUi, type ObxUi } from "./communications-ui";

const made = buildInstructions(world({ behind: { "sub:601": 3 } }), []).fresh;
const box = (records: Instruction[] = made): Outbox => addInstructions(emptyOutbox(), records, "2026-11-29T09:00:00.000Z").value;
const page = (b: Outbox, ui: ObxUi = newObxUi(), library = FULL_LIBRARY) => communicationsPage({ outbox: b, templates: library } as never, ui);

describe("an empty outbox", () => {
  it("says there is nothing yet, what to do, and that OUTCOMES sends nothing itself", () => {
    const h = page(emptyOutbox());
    expect(h).toContain("No messages yet");
    expect(h).toContain("OUTCOMES does not send anything itself yet");
    expect(h).toMatch(/data-obx="download" disabled/);
    expect(h).toContain("Build today&#39;s instructions".replace("&#39;", "'"));
  });
});

describe("with messages", () => {
  it("counts each status, lists a row for each message and says every status in words", () => {
    const h = page(box());
    for (const label of ["Queued", "Exported", "Sent", "Failed"]) expect(h).toContain(`<span>${label}</span>`);
    expect(h).toContain(`<b>${made.length}</b><span>Queued</span>`);
    expect(h.match(/data-obx="open"/g)).toHaveLength(made.length);
    expect(h).toContain("Progress report");
    expect(h).toContain("Payment reminder");
    expect(h).toContain(">Queued</span></td>");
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
    expect(page(box())).toContain(`Download all queued (${made.length})`);
    const h = page(box(), { ...newObxUi(), picked: [made[0]!.id] });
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
    const h = page(emptyOutbox(), { ...newObxUi(), error: "There is nothing queued to download.", note: "2 updated.", skipped: [{ kind: "released", giftKey: "sub:601", why: "Load the full set on the Templates page." }], unknown: ["NOPE", "X"], problems: ["report:sub:601:1: its template is not in your templates any more."] });
    expect(h).toContain("Not done:");
    expect(h).toContain("There is nothing queued to download.");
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

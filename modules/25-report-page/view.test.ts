/**
 * view.test.ts
 *
 * What it does: tests what the report page of a message says (DECISIONS 355): the template merged with today's facts, the phases with their dates, the donor's other reports only when they came in by a code, the fallbacks, and that no password, link or secret is on the page. Invented data only.
 * Who calls it: vitest. Depends on: view.ts, the page builders and the outbox fixture.
 */
import { describe, expect, it } from "vitest";
import { NOW, world, FULL_LIBRARY } from "../23-outbox/fixture";
import { buildInstructions } from "../23-outbox/build";
import { addInstructions } from "../23-outbox/outbox";
import { emptyOutbox, type Instruction } from "../23-outbox/types";
import { codeAskPage, codeEntryPage, lockedPage, noCodePage, passwordPage, WRONG } from "./page-forms";
import { reportPage, splitMail } from "./page-report";
import { reportModel, type ViewInput } from "./view";

const gather = world({ behind: { "sub:601": 3 } });
const made = buildInstructions({ ...gather, org: "demo", newPassword: () => "maple-river-stone-4827", protection: "password" }, []).fresh;
const report = made.find((i) => i.kind === "report")!;
const box = addInstructions(emptyOutbox(), made, NOW).value;
const input = (over: Partial<ViewInput> = {}): ViewInput => ({ gather, library: FULL_LIBRARY.records, extras: [], box, graceDays: 15, renewalDays: 60, org: "demo", orgName: "Sample Foundation", showOthers: false, ...over });

describe("what the page says", () => {
  it("draws the message from today's facts, with the donor's name and the beneficiary's first name, and blanks the password and the link", () => {
    const m = reportModel(report, input());
    expect(m.bodyHtml).toContain("Sample Supporter A");
    expect(m.bodyHtml).not.toContain("Beneficiary 022");
    expect(m.bodyHtml).toContain('href="#report"'); // the button that points at the page itself stays on the page
    expect(m.bodyHtml).not.toMatch(/maple-river|To open it, use this password|https:\/\/reports\.example\.org/);
    expect(m.bodyHtml).toContain("We have not received your latest payment"); // the condition is read from today's facts: payments are behind
  });
  it("lists the phases of the gift with their state and date", () => {
    const m = reportModel(report, input());
    expect(m.phases.length).toBeGreaterThan(0);
    expect(m.phases.every((p) => ["done", "due", "later"].includes(p.state))).toBe(true);
    expect(m.phases.some((p) => p.state === "done" && /^\d\d\/\d\d\/\d\d$/.test(p.when))).toBe(true);
  });
  it("is current: a change in the records shows on the page though the email was made before it", () => {
    const changed = { ...gather, workOrders: gather.workOrders.map((w) => ({ ...(w as unknown as Record<string, unknown>), supporterName: "Sample Supporter Renamed" })) } as never;
    expect(reportModel(report, input({ gather: changed })).bodyHtml).toContain("Sample Supporter Renamed");
    expect(report.mergeValues["supporter"]).toBe("Sample Supporter A");
  });
  it("offers the donor's other sent reports only to a donor who came in by a code, never a switched-off or unsent one", () => {
    const other = { ...report, id: "report:sub:601:2", reportToken: "othertokenothertokenothertoken", status: "sent" as const };
    const revoked = { ...report, id: "report:sub:601:3", reportToken: "revokedtokenrevokedtokenrevoked", status: "sent" as const, access: { passwordHash: "", passwordPlain: "", revokedAt: NOW, log: [], opened: 0, lastOpenedAt: "", reissued: 0 } };
    const b = { ...box, records: [report, other, revoked] as Instruction[] };
    expect(reportModel(report, input({ box: b, showOthers: false })).others).toEqual([]);
    const m = reportModel(report, input({ box: b, showOthers: true }));
    expect(m.others.map((o) => o.href)).toEqual(["/r/demo/othertokenothertokenothertoken"]);
  });
  it("falls back to what the message held when its gift or its template is gone, and says nothing it did not hold", () => {
    const gone = reportModel(report, input({ library: [] }));
    expect(gone.bodyHtml).toContain("<p>");
    const noGift = reportModel(report, input({ gather: { ...gather, assignments: [] } }));
    expect(noGift.bodyHtml).toContain("Sample Supporter A");
    expect(noGift.phases).toEqual([]);
  });
});

describe("the pages", () => {
  const m = reportModel(report, input());
  it("holds the report, a heading, the phases, a print button and no inline script", () => {
    const html = reportPage(m);
    expect(html).toContain("<h1");
    expect(html).toContain("data-print");
    expect(html).toContain("Progress");
    expect(html).not.toMatch(/<script(?![^>]*src="\/report-page\.js")/);
    expect(html).not.toMatch(/\son[a-z]+=/i);
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
  });
  it("escapes the organisation's name and every value", () => {
    const html = reportPage({ ...m, org: '<img src=x onerror=alert(1)>', title: "<script>x</script>", phases: [{ label: "<b>phase</b>", state: "done", when: "<i>" }], others: [{ title: "<u>", date: "d", href: '"><script>y</script>' }] });
    expect(html).not.toMatch(/<img src=x|<script>x|<b>phase|<u>|<script>y/);
  });
  it("splits an email into its body and its styles", () => {
    expect(splitMail("<html><head><style>p{color:red}</style></head><body><p>Hi</p></body></html>")).toEqual({ body: "<p>Hi</p>", styles: "<style>p{color:red}</style>" });
    expect(splitMail("<p>No document</p>").body).toBe("<p>No document</p>");
  });
  it("the forms post to their own address, say the same words for every wrong answer, and never show an address in full", () => {
    for (const html of [passwordPage("Org"), codeAskPage("Org", "s***@example.org"), codeEntryPage("Org", "s***@example.org"), lockedPage("Org"), noCodePage("Org")]) {
      expect(html).not.toMatch(/<form[^>]*action="[^"]+"/);
      expect(html).not.toContain("sam@example.org");
      expect(html).not.toMatch(/<script(?![^>]*src="\/report-page\.js")/);
    }
    expect(passwordPage("Org", WRONG)).toContain(WRONG);
    expect(WRONG).not.toMatch(/link does not|revoked|exist|password is wrong/i);
    expect(codeAskPage("Org", "s***@example.org")).toContain("s***@example.org");
  });
});

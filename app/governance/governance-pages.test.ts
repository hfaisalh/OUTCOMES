/** governance-pages.test.ts: the Governance screens, drawn from the invented sample (decision 515). */
import { describe, expect, it } from "vitest";
import { sampleGovernance } from "../../modules/36-governance/sample";
import { PROFILE } from "../../modules/36-governance/templates";
import type { Section } from "../../modules/36-governance/forms";
import type { View } from "../shared/pages";
import { assessmentHtml } from "./assessment-html";
import { fieldHtml, sectionHtml } from "./form-html";
import { govUi } from "./governance-state";
import { governanceWindowHtml } from "./governance-windows";
import { callsPage, filesPage, libraryLines, mandatesPage } from "./lists-page";
import { mouDocument } from "./mou-window";
import { mousPage } from "./mous-page";
import { relationLines, relationsPage } from "./relations-page";
import { profilePage, protocolPage } from "./profile-page";

const g = sampleGovernance("2026-12-05T09:00:00.000Z");
const view = (over: Partial<View> = {}): View => ({ governance: g, today: "2026-12-05", projects: [{ id: "p1", name: "Sample Partner One" }], proposals: { funders: [{ id: "FND-1", name: "Sample Funder One" }], records: [] }, ...over }) as unknown as View;
const ui = () => ({ ...govUi, note: "", error: "", win: { kind: "" as const, id: "" }, drafts: {}, askDecline: false });

describe("a form drawn from its template", () => {
  it("gives every field a label tied to it, says in words when it is needed, and draws a frozen form as text", () => {
    const f = PROFILE[0]!.fields[0]!;
    const html = fieldHtml(f, "Sample Org", "profile", false);
    expect(html).toContain('<label class="gv-label" for="gf-profile-legalName">Registered name <abbr class="req" title="Needed" aria-hidden="true">*</abbr></label>');
    expect(html).toContain('data-gf="legalName"');
    expect(fieldHtml(f, "Sample Org", "profile", true)).not.toContain("<input");
    expect(fieldHtml({ id: "x", label: "Optional", kind: "text" }, "", "k", true)).toBe(""); // an empty optional field is not shown read only
  });
  it("draws a document or a policy on one line, and a list with an empty line to add into", () => {
    const docs = sectionHtml(PROFILE.find((s) => s.id === "documents") as Section, g.profile.form, "profile");
    expect(docs).toContain("<th>Document</th><th>Held</th><th>Dated</th><th>Valid until</th>");
    const people = sectionHtml(PROFILE.find((s) => s.id === "people") as Section, g.profile.form, "profile");
    expect(people.match(/<tr data-gr>/g)?.length).toBe(3 + 1 + 3 + 1); // three people and three contacts, each list with one empty line
    expect(people).toContain('data-gov="row-add">Add a person');
  });
  it("escapes what a person typed", () => {
    expect(fieldHtml({ id: "x", label: "Name", kind: "text" }, '<b>"x"</b>', "k", false)).toContain("&lt;b&gt;&quot;x&quot;&lt;/b&gt;");
  });
});

describe("the Governance pages", () => {
  it("shows where the profile stands, and offers to confirm only when it is not current", () => {
    const html = profilePage(view(), ui());
    expect(html).toContain('<span class="pill ready">Current</span>');
    expect(html).toContain("Confirmed by Sample Admin");
    expect(html).not.toContain('data-gov="profile-confirm"');
    expect(profilePage(view({ governance: null }), ui())).toContain('data-gov="profile-confirm" disabled');
  });
  it("reads the protocol back in words", () => {
    const html = protocolPage(view(), ui());
    expect(html).toContain("Up to GBP 10,000: <b>1 signature</b>");
    expect(html).toContain("Above GBP 10,000: <b>2 signatures</b>");
  });
  it("lists every partner and funder in the library, with or without a file", () => {
    expect(libraryLines(view()).map((l) => [l.kind, l.name, l.file !== undefined])).toEqual([["partner", "Sample Partner One", false], ["funder", "Sample Funder One", false], ["other", "Sample Field Partner", true], ["other", "Sample Funder", true]]);
    const html = filesPage(view(), ui());
    expect(html).toContain('<span class="pill">No file</span>');
    expect(html).toContain('data-gov="file-open" data-kind="partner" data-ref="p1"');
  });
  it("lists the mandates and the calls with their status in words", () => {
    expect(mandatesPage(view(), ui())).toContain("Waiting for signatures");
    expect(mandatesPage(view(), ui())).toContain("1 of 2, 1 to go");
    const calls = callsPage(view(), ui());
    expect(calls).toContain("CFP-0002");
    expect(calls).toContain('<option value="man1">MAN-0001 Winter relief, Sindh 2027</option>'); // only an approved mandate can have a call
    expect(calls).not.toContain('<option value="man3">');
  });
});

describe("the Governance windows", () => {
  it("offers only the steps a mandate's status allows, and Sign only to a named signatory", () => {
    const waiting = { ...ui(), win: { kind: "mandate" as const, id: "man3" } };
    expect(governanceWindowHtml(view(), waiting, "Sample Stranger")).not.toContain('data-gov="mandate-sign"');
    expect(governanceWindowHtml(view(), waiting, "Sample Chair")).toContain('data-gov="mandate-sign"');
    expect(governanceWindowHtml(view(), waiting, "Sample Director")).not.toContain('data-gov="mandate-sign"'); // already signed
    const approved = governanceWindowHtml(view(), { ...ui(), win: { kind: "mandate" as const, id: "man1" } }, "Sample Chair");
    expect(approved).toContain("Draft another call");
    expect(approved).not.toContain('data-gf="title"'); // frozen: shown as text
  });
  it("shows a call with its preview and what is still to settle, and a file with its decision", () => {
    const call = governanceWindowHtml(view(), { ...ui(), win: { kind: "call" as const, id: "call2" } }, "You");
    expect(call).toContain("things to settle first");
    expect(call).toContain('<p class="gv-doc-kind">Call for proposal</p>');
    expect(call).toContain("Sample Relief Foundation");
    const file = governanceWindowHtml(view(), { ...ui(), win: { kind: "file" as const, id: g.files[0]!.id } }, "You");
    expect(file).toContain("Approved with conditions");
    expect(governanceWindowHtml(view(), { ...ui(), win: { kind: "file" as const, id: "gone" } }, "You")).toBe("");
  });
  it("marks the chosen answer for a screen reader, and offers to clear it", () => {
    const html = assessmentHtml({ "1.1a": "yes" }, "");
    expect(html).toContain('class="on" aria-pressed="true" data-gov="answer" data-q="1.1a" data-a=""');
    expect(html).toContain('aria-pressed="false" data-gov="answer" data-q="1.1a" data-a="no"');
  });
});

describe("memoranda of understanding (decisions 516, 517)", () => {
  it("lists every partner and funder, with or without an MoU, and offers to start one", () => {
    const html = mousPage(view(), ui());
    expect(html).toContain('data-gov="mou-new" data-kind="partner" data-ref="p1" data-name="Sample Partner One"');
    expect(html).toContain('<span class="pill">No MoU</span>');
    expect(html).toContain("Waiting for their signature");
    expect(html).toMatch(/<span class="pill ready">In force<\/span>/);
  });
  it("draws the document from the form: the parties, each clause, which bind, and who signed", () => {
    const signed = g.mous[0]!;
    const doc = mouDocument(g, signed, signed.form);
    expect(doc).toContain("<h3>Sample Relief Foundation and Sample Field Partner</h3>");
    expect(doc.match(/<span class="pill">binding<\/span>/g)?.length).toBe(3);
    expect(doc).toContain("2. No commitment to fund");
    expect(doc).toContain("Sample Partner Director, 05/12/26");
    const theirs = mouDocument(g, signed, { values: { ...signed.form.values, terms: "Theirs (the other organisation's own document)", theirRef: "SAMPLE-DOC-9", theirSummary: "Sample points" }, rows: {} });
    expect(theirs).toContain("signed on the terms of Sample Field Partner, in its document SAMPLE-DOC-9");
    expect(theirs).not.toContain("2. No commitment to fund");
  });
  it("shows a frozen MoU as text, asks for their signature when ours are in, and offers a new version when in force", () => {
    const waiting = governanceWindowHtml(view(), { ...ui(), win: { kind: "mou" as const, id: g.mous[1]!.id } }, "Sample Chair");
    expect(waiting).toContain('data-gov-form="countersign"');
    expect(waiting).not.toContain('data-gf="years"');
    const inForce = governanceWindowHtml(view(), { ...ui(), win: { kind: "mou" as const, id: g.mous[0]!.id } }, "Sample Chair");
    expect(inForce).toContain('data-gov="mou-renew"');
    expect(inForce).toContain("a solicitor to confirm");
    expect(inForce).toContain('data-gov="print"');
  });
});

describe("the Relationships page (decision 519)", () => {
  it("puts an organisation with work under way and no MoU first, with the warning and the next step in words", () => {
    const v = view({ assignments: { records: [{ key: "k1", partnerId: "p1" }, { key: "k2", partnerId: "p1" }] } as never });
    const lines = relationLines(v);
    expect(lines[0]).toMatchObject({ name: "Sample Partner One", workWords: "2 gifts assigned" });
    const html = relationsPage(v, ui());
    expect(html).toContain("Work is under way with no MoU in force.");
    expect(html).toContain("Next: Start an MoU.");
    expect(html).toContain('data-gov="mou-new" data-kind="partner" data-ref="p1"');
    expect(html).toMatch(/<b>1<\/b><span>Out of order<\/span>/);
  });
});

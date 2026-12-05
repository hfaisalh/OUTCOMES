/** governance.test.ts: the Governance rules end to end, with the invented sample (decision 515). Doubles as an example of how the pieces fit. */
import { describe, expect, it } from "vitest";
import { applyGovernanceAction } from "./actions";
import { ALL_QUESTIONS, assess, PILLARS, setAnswer, tierOf } from "./assessment";
import { callProblems } from "./calls";
import { cleared, fileStanding } from "./files";
import { cleanForm, cleanValue, emptyForm, filledShare, missingOf } from "./forms";
import { ladderOf } from "./ladder";
import { contextRisk, mandateProblems } from "./mandates";
import { CLAUSES } from "./mou-template";
import { mouProblems, mouStanding } from "./mous";
import { contactFor, fileHeld, heldLine, linkedShare, linksOutside, packFill, packTemplate, profileSummary, saveProfile, standingOf, versionOf } from "./profile";
import { signaturesNeeded } from "./protocol";
import { allYes, SAMPLE_MANDATE, SAMPLE_PROFILE, SAMPLE_PROTOCOL, sampleGovernance } from "./sample";
import { MANDATE, PROFILE } from "./templates";
import { governanceTodo } from "./todo";
import { emptyGovernance, type Done, type Governance } from "./types";

const AT = "2026-12-05T09:00:00.000Z", TODAY = "2026-12-05";
const ok = (r: Done | null): Governance => { if (!r || "error" in r) throw new Error(r ? r.error : "not understood"); return r.value; };
const refused = (r: Done | null): string => (r && "error" in r ? r.error : "");
const act = (g: Governance, body: Record<string, unknown>, by = "Sample Admin") => applyGovernanceAction(g, body, by, AT);

describe("a form is kept to its template", () => {
  it("keeps clean values, drops a field the template does not name, and refuses a bad date or number", () => {
    const r = cleanForm(PROFILE, emptyForm(), { values: { legalName: "  Sample Org  ", invented: "x", established: "2020-01-31" } });
    expect("value" in r && r.value.values).toEqual({ legalName: "Sample Org", established: "2020-01-31" });
    expect(cleanForm(PROFILE, emptyForm(), { values: { established: "31/01/2020" } })).toEqual({ error: "Established: choose a date." });
    expect(cleanValue({ id: "x", label: "Share", kind: "percent" }, "140")).toEqual({ error: "Share: a share cannot be more than 100." });
    expect(cleanValue({ id: "x", label: "Email", kind: "email" }, "not an address")).toEqual({ error: "Email: that does not look like an email address." });
  });
  it("keeps what was saved when a field is not sent, and drops an empty row", () => {
    const first = cleanForm(PROFILE, emptyForm(), { values: { legalName: "Sample Org" }, rows: { people: [{ name: "Sample Chair", role: "Chair" }, {}] } });
    const then = cleanForm(PROFILE, "value" in first ? first.value : emptyForm(), { values: { regNumber: "1" } });
    expect("value" in then && then.value.values["legalName"]).toBe("Sample Org");
    expect("value" in then && then.value.rows["people"]).toHaveLength(1);
  });
  it("says what is missing, and how much is filled", () => {
    expect(missingOf(MANDATE, emptyForm())).toContain("Title");
    expect(missingOf(PROFILE, SAMPLE_PROFILE)).toEqual([]);
    expect(filledShare(PROFILE, emptyForm())).toBe(0);
  });
});

describe("the governance assessment", () => {
  it("scores a Yes to everything as 100 and tier 1, and a No to everything as 0 and tier 4", () => {
    expect(assess(allYes())).toMatchObject({ complete: true, score: 100, tier: 1, gaps: [] });
    const allNo = Object.fromEntries(ALL_QUESTIONS.map((x) => [x.id, x.bad ? "yes" : "no"])) as never;
    expect(assess(allNo)).toMatchObject({ score: 0, tier: 4 });
  });
  it("gives half for Unable to say, no tier until every question is answered, and the weak gates with what to do", () => {
    const some = assess({ "1.1a": "unable", "1.1b": "no", "1.1c": "no" });
    expect(some.complete).toBe(false);
    expect(some.tier).toBeNull();
    expect(some.gaps[0]).toMatchObject({ gate: "1.1", urgency: 1 });
    expect(some.pillars[0]?.score).toBe(2);
  });
  it("has five pillars adding up to the same points each way, and the tier bands", () => {
    expect(PILLARS).toHaveLength(5);
    expect([tierOf(90), tierOf(89), tierOf(75), tierOf(60), tierOf(59)]).toEqual([1, 2, 2, 3, 4]);
    expect(setAnswer({}, "9.9z", "yes")).toEqual({ error: "That question is not part of the assessment." });
  });
});

describe("the standing profile", () => {
  it("is confirmed only when complete, is current for 12 months, and loses its confirmation when changed", () => {
    expect(refused(act(emptyGovernance(), { action: "gov-profile-confirm" }))).toContain("Not complete yet");
    const g = sampleGovernance(AT);
    expect(standingOf(g.profile, TODAY)).toBe("current");
    expect(standingOf(g.profile, "2027-11-01")).toBe("due");
    expect(standingOf(g.profile, "2027-12-06")).toBe("lapsed");
    const changed = ok(act(g, { action: "gov-profile-save", form: { values: { website: "new.example.org" } } }));
    expect(standingOf(changed.profile, TODAY)).toBe("draft");
  });
  it("flags what runs out, a declaration that needs a look, and gives the contact for a purpose", () => {
    const g = sampleGovernance(AT);
    expect(profileSummary(g.profile, "2027-09-01").expiries.map((e) => e.label)).toContain("Insurance certificate");
    const odd = ok(act(g, { action: "gov-profile-save", form: { values: { "dec.investigated": "yes" } } }));
    expect(profileSummary(odd.profile, TODAY).concerns).toHaveLength(1);
    expect(contactFor(g.profile, "Finance")?.["name"]).toBe("Sample Finance Lead");
    expect(contactFor(g.profile, "Reports and media")?.["name"]).toBe("Sample Programmes Lead"); // none of that purpose: the main focal person
  });
});

describe("the packs, by tier (decision 516)", () => {
  it("keeps what is not public out of the public pack, and puts everything in the full pack", () => {
    const pub = packTemplate(1), full = packTemplate(2);
    const ids = (t: typeof pub): string[] => t.flatMap((s) => [...s.fields.map((f) => f.id), ...(s.lists ?? []).flatMap((l) => l.columns.map((c) => `${l.id}.${c.id}`))]);
    expect(ids(pub)).toEqual(expect.arrayContaining(["legalName", "regNumber", "people.name", "people.role", "pol.safeguarding", "pol.safeguarding.status", "dec.litigation"]));
    for (const secret of ["people.dob", "people.nationality", "bankName", "largestFunder", "funders.name", "dec.detail"]) { expect(ids(pub)).not.toContain(secret); expect(ids(full)).toContain(secret); }
    expect(packFill(sampleGovernance(AT).profile, 1).filled).toBeGreaterThan(40);
  });
  it("holds no identity document and no bank account number in either pack", () => {
    const labels = packTemplate(2).flatMap((s) => [...s.fields, ...(s.lists ?? []).flatMap((l) => [...l.columns])]).map((f) => `${f.id} ${f.label}`).join(" | ");
    expect(labels).not.toMatch(/passport|id number|account number|iban|sort code/i);
  });
});

describe("papers issued by others: facts and a link, never a file (decision 518)", () => {
  it("keeps a link only when it is an https address", () => {
    const f = { id: "x", label: "Kept at (link)", kind: "link" as const };
    expect(cleanValue(f, "https://drive.example.org/folder/abc")).toEqual({ value: "https://drive.example.org/folder/abc" });
    expect(cleanValue(f, "http://drive.example.org/a")).toEqual({ error: "Kept at (link): a link must start with https:// and hold no spaces." });
    expect(cleanValue(f, "javascript:alert(1)")).toHaveProperty("error");
  });
  it("refuses a link outside the document store, where one is named, and keeps links out of the public pack", () => {
    const g = sampleGovernance(AT);
    expect(g.profile.form.values["doc.registration.link"]).toBe("https://drive.example.org/outcomes/registration");
    expect(linkedShare(g.profile.form)).toEqual({ linked: 2, held: 32 });
    expect(refused(act(g, { action: "gov-profile-save", form: { values: { "pol.finance.link": "https://elsewhere.example.com/x" } } }))).toContain("A link is not in your document store");
    expect(JSON.stringify(packTemplate(1))).not.toContain(".link");
    expect(JSON.stringify(packTemplate(2))).toContain("doc.registration.link");
  });
});

describe("a document filed by AMAL Platform (decision 521)", () => {
  it("knows each line, its section, and that identity documents go to their own folder", () => {
    expect(heldLine("doc.registration")).toEqual({ field: "doc.registration", label: "Registration certificate", section: "Documents" });
    expect(heldLine("pol.finance")?.section).toBe("Policies");
    expect(heldLine("doc.ids")).toEqual({ field: "doc.ids", label: "ID of directors and signatories", section: "Identity (restricted)" });
    expect(heldLine("doc.registration.link")).toBeUndefined();
    expect(heldLine("legalName")).toBeUndefined();
  });
  it("marks the line held with the link, the file and the next version, takes the confirmation away, and is not caught by the store's link check", () => {
    const g = sampleGovernance(AT);
    const next = fileHeld(g.profile, "pol.finance", { id: "f1", link: "https://drive.google.com/file/d/f1/view" }, { by: "Sample Admin", at: AT });
    expect(next.form.values).toMatchObject({ "pol.finance": "yes", "pol.finance.file": "f1", "pol.finance.ver": "1" });
    expect(next.confirmed).toBeUndefined();
    expect(versionOf(fileHeld(next, "pol.finance", { id: "f2", link: "https://drive.google.com/file/d/f2/view" }, { by: "Sample Admin", at: AT }), "pol.finance")).toBe(2);
    expect(linksOutside(next.form)).toEqual([]); // filed by OUTCOMES, so in the store by definition
    expect("value" in saveProfile(next, { values: { website: "x.example.org" } }, { by: "Sample Admin", at: AT })).toBe(true); // a later save keeps the file's facts
  });
});

describe("the protocol and a mandate", () => {
  it("asks for the signatures the amount needs, and two when no band fits", () => {
    expect(signaturesNeeded(SAMPLE_PROTOCOL, 9000)).toBe(1);
    expect(signaturesNeeded(SAMPLE_PROTOCOL, 50000)).toBe(2);
    expect(signaturesNeeded(emptyForm(), 5)).toBe(2);
    expect(refused(act(emptyGovernance(), { action: "gov-protocol-save", form: { rows: { signatories: [{ name: "Sample Chair", title: "Chair" }], bands: [{ signatures: "3" }] } } }))).toContain("only 1 person may sign");
  });
  it("is not sent until complete and every alignment check is yes", () => {
    expect(mandateProblems(emptyForm(), SAMPLE_PROTOCOL).length).toBeGreaterThan(5);
    expect(mandateProblems({ ...SAMPLE_MANDATE, values: { ...SAMPLE_MANDATE.values, "chk.lawful": "no" } }, SAMPLE_PROTOCOL)[0]).toContain("Alignment check failed");
    expect(mandateProblems(SAMPLE_MANDATE, emptyForm())[0]).toContain("does not yet say who may sign");
    expect(contextRisk(SAMPLE_MANDATE)).toEqual({ average: 2.8, level: "Medium" });
  });
  it("is approved by its last signature, only from named signatories, each once", () => {
    const g = sampleGovernance(AT);
    const [approved, waiting] = g.mandates;
    expect(approved).toMatchObject({ ref: "MAN-0001", status: "approved", needed: 2 });
    expect(waiting).toMatchObject({ status: "signing", needed: 2 });
    expect(refused(act(g, { action: "gov-mandate-sign", id: waiting!.id }, "Sample Stranger"))).toContain("Only a signatory");
    expect(refused(act(g, { action: "gov-mandate-sign", id: waiting!.id }, "sample director"))).toBe("You have already signed this mandate.");
    expect(ok(act(g, { action: "gov-mandate-sign", id: waiting!.id }, "Sample Chair")).mandates[1]?.status).toBe("approved");
  });
  it("is frozen once sent, can be declined with a reason, and only a draft is removed", () => {
    const g = sampleGovernance(AT), waiting = g.mandates[1]!;
    expect(refused(act(g, { action: "gov-mandate-save", id: waiting.id, form: { values: { title: "x" } } }))).toContain("no longer a draft");
    expect(refused(act(g, { action: "gov-mandate-decline", id: waiting.id, why: "" }, "Sample Chair"))).toContain("Say why");
    expect(ok(act(g, { action: "gov-mandate-decline", id: waiting.id, why: "Funds not confirmed" }, "Sample Chair")).mandates[1]?.status).toBe("declined");
    expect(refused(act(g, { action: "gov-mandate-remove", id: waiting.id }))).toContain("Only a draft");
    expect(ok(act(g, { action: "gov-mandate-reopen", id: waiting.id })).mandates[1]).toMatchObject({ status: "draft", signatures: [] });
    expect(refused(act(g, { action: "gov-mandate-reopen", id: g.mandates[0]!.id }))).toContain("A call for proposal was made");
  });
});

describe("a call for proposal", () => {
  it("is drafted from an approved mandate with what is known called in", () => {
    const g = sampleGovernance(AT), c = g.calls[0]!;
    expect(c).toMatchObject({ ref: "CFP-0002", status: "draft", mandateId: g.mandates[0]!.id });
    expect(c.form.values).toMatchObject({ ceiling: "50000", currency: "GBP", support: "12", where: "Sindh, Pakistan", sendTo: "Sample Programmes Lead", finalBy: "2027-04-11" });
    expect(c.form.rows["lines"]).toHaveLength(2);
    expect(refused(act(g, { action: "gov-call-new", mandateId: g.mandates[1]!.id }))).toContain("not approved yet");
  });
  it("cannot ask for more than its mandate allows, and its dates, shares and weights must hold", () => {
    const g = sampleGovernance(AT), c = g.calls[0]!, m = g.mandates[0];
    expect(callProblems(c.form, m).some((p) => p.includes("Still needed"))).toBe(true);
    const full = { values: { ...c.form.values, summary: "s", who: "w", deadline: "2026-12-08", decisionBy: "2026-12-10", applicants: "Named organisations only" }, rows: c.form.rows };
    expect(callProblems(full, m)).toEqual([]);
    expect(callProblems({ ...full, values: { ...full.values, ceiling: "60000" } }, m)[0]).toContain("above the 50000");
    expect(callProblems({ ...full, values: { ...full.values, decisionBy: "2026-12-01" } }, m)[0]).toContain("is before");
    expect(callProblems({ ...full, rows: { ...full.rows, instalments: [{ share: "70", condition: "On signature by both sides" }] } }, m)[0]).toContain("add up to 70");
    expect(callProblems({ ...full, values: { ...full.values, end: "2027-06-01", finalBy: "2027-07-01" } }, m)[0]).toContain("after the mandate's latest end");
  });
  it("is frozen once issued, then closed; only a draft is removed", () => {
    const g = sampleGovernance(AT), c = g.calls[0]!;
    const filled = ok(act(g, { action: "gov-call-save", id: c.id, form: { values: { summary: "s", who: "w", deadline: "2026-12-08", decisionBy: "2026-12-10" } } }));
    const issued = ok(act(filled, { action: "gov-call-issue", id: c.id }));
    expect(issued.calls[0]).toMatchObject({ status: "issued", issued: { by: "Sample Admin" } });
    expect(refused(act(issued, { action: "gov-call-save", id: c.id, form: { values: { summary: "x" } } }))).toContain("is not changed");
    expect(refused(act(issued, { action: "gov-call-remove", id: c.id }))).toContain("Only a draft");
    expect(ok(act(issued, { action: "gov-call-close", id: c.id })).calls[0]?.status).toBe("closed");
  });
});

describe("the due diligence library", () => {
  it("keeps one file for each organisation, and a decision needs the assessment, the screening and the bank check", () => {
    const g = sampleGovernance(AT), [done, open] = g.files;
    expect(done?.decision).toMatchObject({ result: "conditional", until: "2027-12-05" });
    expect(fileStanding(done!, TODAY)).toBe("current");
    expect(cleared(done, TODAY)).toBe(true);
    expect(cleared(done, "2027-12-06")).toBe(false);
    expect(fileStanding(open!, TODAY)).toBe("open");
    expect(refused(act(g, { action: "gov-file-decide", id: open!.id, result: "approved" }))).toContain("Answer the whole assessment first");
    const again = ok(act(g, { action: "gov-file-open", kind: "other", refId: "", name: "sample field partner" }));
    expect(again.files).toHaveLength(2);
  });
  it("cannot approve over an open screening match, and a change after a decision takes the decision away", () => {
    const g = sampleGovernance(AT), done = g.files[0]!;
    const matched = ok(act(g, { action: "gov-file-save", id: done.id, form: { values: { "scr.result": "Possible match, open" } } }));
    expect(matched.files[0]?.decision).toBeUndefined();
    expect(refused(act(matched, { action: "gov-file-decide", id: done.id, result: "approved" }))).toContain("not resolved");
    expect(ok(act(matched, { action: "gov-file-decide", id: done.id, result: "declined" })).files[0]?.decision?.result).toBe("declined");
  });
});

describe("a memorandum of understanding (decisions 516, 517)", () => {
  it("starts with the mutual wording, three years, and nothing that promises funding", () => {
    const g = ok(act(emptyGovernance(), { action: "gov-mou-new", kind: "other", refId: "", name: "Sample Other Org" }));
    const m = g.mous[0]!;
    expect(m).toMatchObject({ ref: "MOU-0001", version: 1, status: "draft" });
    expect(m.form.values).toMatchObject({ years: "3", theirName: "Sample Other Org", terms: "Mutual (the default wording, the same duties on both sides)" });
    expect(m.form.values["cl.nofunding"]).toContain("commits neither party to give or accept funding");
    expect(CLAUSES.filter((c) => c.binding).map((c) => c.id)).toEqual(["confidentiality", "data", "binding"]);
  });
  it("needs our signatures, then theirs, and stands for its term from the later signing day", () => {
    const g = sampleGovernance(AT), [inForceOne, waiting] = g.mous;
    expect(inForceOne).toMatchObject({ status: "signed", needed: 2, inForce: "2026-12-05", until: "2029-12-04", theirs: { names: "Sample Partner Director" } });
    expect(waiting?.status).toBe("countersign");
    expect([mouStanding(inForceOne, TODAY), mouStanding(inForceOne, "2029-10-01"), mouStanding(inForceOne, "2029-12-05"), mouStanding(waiting, TODAY), mouStanding(undefined, TODAY)]).toEqual(["current", "due", "expired", "progress", "none"]);
    expect(refused(act(g, { action: "gov-mou-countersign", id: waiting!.id, names: "", on: "2026-12-05" }))).toContain("Say who signed");
    expect(refused(act(g, { action: "gov-mou-countersign", id: waiting!.id, names: "Sample Signer", on: "2027-01-01" }))).toContain("cannot be in the future");
  });
  it("is frozen once sent, is one per organisation at a time, and a new version ends the old when it comes into force", () => {
    const g = sampleGovernance(AT), first = g.mous[0]!;
    expect(refused(act(g, { action: "gov-mou-save", id: first.id, form: { values: { scope: "x" } } }))).toContain("no longer a draft");
    expect(refused(act(g, { action: "gov-mou-new", kind: first.kind, refId: first.refId, name: first.name }))).toContain("in force. Start a new version");
    let v2 = ok(act(g, { action: "gov-mou-renew", id: first.id }));
    const next = v2.mous[v2.mous.length - 1]!;
    expect(next).toMatchObject({ version: 2, replaces: first.id, status: "draft" });
    v2 = ok(act(v2, { action: "gov-mou-send", id: next.id }));
    v2 = ok(act(v2, { action: "gov-mou-sign", id: next.id }, "Sample Chair"));
    v2 = ok(act(v2, { action: "gov-mou-sign", id: next.id }, "Sample Director"));
    v2 = ok(act(v2, { action: "gov-mou-countersign", id: next.id, names: "Sample Signer", on: TODAY }));
    expect(v2.mous.find((m) => m.id === first.id)).toMatchObject({ status: "ended", ended: { why: `Replaced by ${next.ref}, version 2.` } });
    expect(refused(act(g, { action: "gov-mou-remove", id: first.id }))).toContain("Only a draft");
  });
  it("on their terms asks for their reference and main points, not our clauses", () => {
    const g = ok(act(sampleGovernance(AT), { action: "gov-mou-new", kind: "other", refId: "", name: "Sample Large Funder" }));
    const m = g.mous[g.mous.length - 1]!;
    const theirs = { values: { ...m.form.values, terms: "Theirs (the other organisation's own document)", "cl.purpose": "" }, rows: {} };
    expect(mouProblems(theirs, SAMPLE_PROTOCOL)).toEqual(["Still needed: their document reference, since it is on their terms.", "Still needed: the main points of their terms."]);
    expect(mouProblems({ values: { ...m.form.values, "cl.purpose": "" }, rows: {} }, SAMPLE_PROTOCOL)).toEqual(['The clause "Purpose and principles" is empty.']);
  });
  it("lets a due diligence approval be recorded only while an MoU is in force, and a decline at any time", () => {
    const g = sampleGovernance(AT), open = g.files[1]!;
    let x = g;
    for (const [question, answer] of Object.entries(allYes())) x = ok(act(x, { action: "gov-answer", file: open.id, question, answer }));
    x = ok(act(x, { action: "gov-file-save", id: open.id, form: { values: { "scr.result": "Clear", "bank.verified": TODAY } } }));
    expect(refused(act(x, { action: "gov-file-decide", id: open.id, result: "approved" }))).toContain("Sign an MoU with this organisation first");
    expect(ok(act(x, { action: "gov-file-decide", id: open.id, result: "declined" })).files[1]?.decision?.result).toBe("declined");
    const signed = ok(act(x, { action: "gov-mou-countersign", id: g.mous[1]!.id, names: "Sample Funder Director", on: TODAY }));
    expect(ok(act(signed, { action: "gov-file-decide", id: open.id, result: "approved" })).files[1]?.decision?.result).toBe("approved");
  });
});

describe("the ladder of one relationship (decisions 516, 519)", () => {
  it("names the next step when nothing is under way, and never warns then", () => {
    const g = sampleGovernance(AT);
    expect(ladderOf(undefined, undefined, 0, TODAY)).toMatchObject({ rung: 0, next: "Start an MoU", warnings: [] });
    expect(ladderOf(g.mous[1], undefined, 0, TODAY)).toMatchObject({ rung: 0, next: "Finish and sign the MoU" });
    expect(ladderOf(g.mous[0], undefined, 0, TODAY)).toMatchObject({ rung: 1, next: "Open a due diligence file" });
    expect(ladderOf(g.mous[0], g.files[0], 0, TODAY)).toMatchObject({ rung: 2, next: "", warnings: [] });
  });
  it("warns, without blocking, when work is under way without the steps before it, or something has run out", () => {
    const g = sampleGovernance(AT);
    expect(ladderOf(undefined, undefined, 4, TODAY).warnings).toEqual(["Work is under way with no MoU in force.", "Work is under way with no current due diligence."]);
    expect(ladderOf(g.mous[0], g.files[0], 4, TODAY)).toMatchObject({ rung: 3, warnings: [] });
    expect(ladderOf(g.mous[0], g.files[0], 4, "2029-12-10").warnings).toEqual(["Work is under way and the MoU has expired.", "Work is under way and the due diligence has lapsed."]);
    expect(ladderOf(g.mous[0], g.files[0], 0, "2029-11-01").warnings).toContain("The MoU is due for renewal.");
  });
});

describe("what needs a person today", () => {
  it("counts a mandate waiting, a file that ran out and a profile to confirm, and says nothing of an untouched profile", () => {
    expect(governanceTodo(emptyGovernance(), TODAY)).toMatchObject({ count: 0, words: "" });
    const g = sampleGovernance(AT);
    expect(governanceTodo(g, TODAY)).toEqual({ count: 1, words: "1 mandate waits for signatures.", page: "gov-mandates" });
    expect(governanceTodo(g, "2027-12-20")).toMatchObject({ count: 6, words: "3 of your documents are running out or have run out; 1 mandate waits for signatures; 1 due diligence file is due or lapsed; your profile has lapsed." });
    expect(governanceTodo(g, "2029-11-01")).toMatchObject({ page: "gov-mous" }); // the MoU in force is in its last 90 days
  });
});

describe("a request that is not known", () => {
  it("returns nothing, so the caller can say it is not understood", () => {
    expect(act(emptyGovernance(), { action: "gov-something" })).toBeNull();
    expect(act(emptyGovernance(), { action: "gov-mandate-fly", id: "x" })).toEqual({ error: "That mandate is not found." });
  });
});

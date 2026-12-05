/**
 * sample.ts
 *
 * What it does: invented Governance records for a sandbox and for the tests (DECISIONS 515): a complete, confirmed profile; a protocol with two signatories; one approved mandate with a call drafted from it; one mandate waiting for its second signature; two due diligence files, one approved and one in review; and two MoUs, one in force and one waiting for the other side to sign.
 * Who calls it: the sample setup of a sandbox (modules/00-platform/outcomes/sample.ts) and the tests of this module. Depends on: the rules of this module, so the sample is made the same way a person would make it. Pure.
 * Rule: every name here is invented. Nothing is taken from a real organisation.
 */

import { ALL_QUESTIONS, type Answers } from "./assessment.js";
import { applyGovernanceAction } from "./actions.js";
import type { FormData } from "./forms.js";
import { DOCUMENTS, POLICIES } from "./templates.js";
import { emptyGovernance, type Governance } from "./types.js";

export const SAMPLE_SIGNATORIES = ["Sample Chair", "Sample Director"];
const held = (prefix: string, list: readonly { id: string; expires?: boolean }[]): Record<string, string> => Object.fromEntries(list.flatMap((h) => [[`${prefix}.${h.id}`, "yes"], ...(prefix === "pol" ? [[`${prefix}.${h.id}.status`, "Implemented"]] : []), [`${prefix}.${h.id}.date`, "2026-03-01"], ...(h.expires ? [[`${prefix}.${h.id}.until`, "2027-09-30"]] : [])]));
export const allYes = (): Answers => Object.fromEntries(ALL_QUESTIONS.map((x) => [x.id, x.bad ? "no" : "yes"])) as Answers;

export const SAMPLE_PROFILE: FormData = {
  values: {
    legalName: "Sample Relief Foundation", workingName: "SRF", legalStatus: "Registered charity", regNumber: "SAMPLE-0001", regBody: "Sample Charity Regulator", regCountry: "United Kingdom", established: "2005-04-01",
    address: "1 Sample Street, Sample Town", website: "sample.example.org", countries: "Pakistan, Kenya", mission: "Relief and development for families in need.",
    currency: "GBP", yearEnd: "31 March", income1: "2400000", income2: "2100000", spend1: "2250000", largestFunder: "18", auditor: "Sample Auditors LLP", bankName: "Sample Bank, United Kingdom", transfer: "Bank to bank",
    ...held("doc", DOCUMENTS), ...held("pol", POLICIES),
    "dec.investigated": "no", "dec.sanctions": "no", "dec.political": "no", "dec.conflicts": "yes", "dec.incidents": "no", "dec.litigation": "no", "dec.terminated": "no", "dec.accurate": "yes",
    docStore: "https://drive.example.org/outcomes/", "doc.registration.ref": "Sample Charity Regulator, SAMPLE-0001", "doc.registration.link": "https://drive.example.org/outcomes/registration", "doc.accounts.ref": "Sample Auditors LLP, year to 31 March 2026", "doc.accounts.link": "https://drive.example.org/outcomes/accounts-2026",
    orgType: "International organisation", officesAbroad: "no", officeCountries: "Delivery in Pakistan and Kenya is through partners.", beneficiaries: "Families in need, orphans and communities without safe water.", memberships: "Sample Network of Relief Agencies",
    staffFull: "23", staffPart: "5", volunteers: "22", staffRoles: "Programmes 6, fundraising 10, finance 3, administration 9", budgetUsd: "3000000",
  },
  rows: {
    people: [{ name: "Sample Chair", role: "Chair of trustees", since: "2019-01-01", occupation: "Doctor", nationality: "British", dob: "1970-01-01" }, { name: "Sample Director", role: "Managing director", since: "2015-06-01", nationality: "British" }, { name: "Sample Trustee", role: "Trustee" }],
    areas: [{ area: "Emergency response", years: "20" }, { area: "Water and sanitation", years: "12" }, { area: "Orphan and child care", years: "15" }],
    income: [{ type: "Individual donors", share: "82", where: "United Kingdom" }, { type: "Donor organisations", share: "18", where: "United Kingdom and Europe" }],
    funders: [{ name: "Sample Supporter Foundation", project: "Water and care, Sindh", amount: "60000", where: "United Kingdom" }],
    record: [{ sector: "Water and sanitation", years: "12", project: "Village hand pumps", budget: "400000", where: "South Asia", partner: "Sample Field Partner" }, { sector: "Emergency response", years: "20", project: "Winter relief", budget: "250000", where: "South Asia" }],
    largest: [{ project: "Sample Orphan Care Home", donor: "Many individual donors", budget: "GBP 2 million" }],
    contacts: [{ role: "Main focal person", name: "Sample Programmes Lead", title: "Head of programmes", email: "programmes@sample.example.org" }, { role: "Finance", name: "Sample Finance Lead", title: "Finance manager", email: "finance@sample.example.org" }, { role: "Safeguarding lead", name: "Sample Safeguarding Lead", email: "safeguarding@sample.example.org" }],
  },
};
export const SAMPLE_PROTOCOL: FormData = { values: { currency: "GBP", reviewed: "2026-01-15" }, rows: { signatories: SAMPLE_SIGNATORIES.map((name, i) => ({ name, title: i === 0 ? "Chair of trustees" : "Managing director" })), bands: [{ upTo: "10000", signatures: "1", note: "The managing director" }, { signatures: "2", note: "The chair and the managing director" }] } };
export const SAMPLE_MANDATE: FormData = {
  values: {
    title: "Winter relief, Sindh 2027", purpose: "Winter kits and food for displaced families in Sindh.", meeting: "2026-11-20", minute: "SAMPLE-MIN-14", country: "Pakistan", area: "Sindh", sector: "Non-food items", type: "Emergency",
    amount: "50000", currency: "GBP", fund: "Sample Winter Appeal (restricted)", direct: "88", support: "12", start: "2026-12-15", end: "2027-02-28",
    "chk.objects": "yes", "chk.values": "yes", "chk.nonpolitical": "yes", "chk.lawful": "yes", "chk.safeguarding": "yes", "chk.funds": "yes",
    "risk.political": "3", "risk.economic": "3", "risk.social": "2", "risk.technical": "3", "risk.legal": "2", "risk.environment": "4", "risk.transfer": "Bank to bank", "risk.appetite": "Medium: new partners with conditions",
    route: "Invited call (named organisations)", routeWhy: "Three partners already hold a current file.", results: "Families are protected from the cold and have food for a week.", reportBack: "A one-page report at the March meeting.",
  },
  rows: { benefits: [{ benefit: "Winter kit", unit: "household", target: "240", benchmark: "100" }, { benefit: "Hot meals for a week", unit: "household", target: "240", benchmark: "75" }] },
};

// Is this still the sample, untouched enough to be taken away with the rest of the sample data.
export const isSampleGovernance = (g: Governance | undefined): boolean => g?.profile.form.values["legalName"] === SAMPLE_PROFILE.values["legalName"];
// Has nobody started Governance here yet.
export const isEmptyGovernance = (g: Governance | undefined): boolean => !g || (Object.keys(g.profile.form.values).length === 0 && g.files.length === 0 && (g.mous ?? []).length === 0 && g.mandates.length === 0 && g.calls.length === 0 && Object.keys(g.protocol.values).length === 0);

// Runs a list of requests, as a person would press them, and stops on the first that is refused.
function run(g: Governance, steps: [Record<string, unknown>, string][], at: string): Governance {
  let now = g;
  for (const [body, by] of steps) { const r = applyGovernanceAction(now, body, by, at); if (r && !("error" in r)) now = r.value; }
  return now;
}

export function sampleGovernance(at: string, partner?: { id: string; name: string }, funder?: { id: string; name: string }, me = ""): Governance {
  const admin = "Sample Admin";
  // Rule: whoever loads the sample is made a signatory too, so they can sign the mandate that waits and see it approved.
  const protocol: FormData = me === "" || SAMPLE_SIGNATORIES.includes(me) ? SAMPLE_PROTOCOL : { ...SAMPLE_PROTOCOL, rows: { ...SAMPLE_PROTOCOL.rows, signatories: [...(SAMPLE_PROTOCOL.rows["signatories"] ?? []), { name: me, title: "You (added by the sample, to try signing)" }] } };
  let g = run(emptyGovernance(), [
    [{ action: "gov-profile-save", form: SAMPLE_PROFILE }, admin], ...Object.entries(allYes()).map(([question, answer]): [Record<string, unknown>, string] => [{ action: "gov-answer", question, answer }, admin]),
    [{ action: "gov-profile-confirm" }, admin], [{ action: "gov-protocol-save", form: protocol }, admin],
    [{ action: "gov-mandate-new" }, admin],
  ], at);
  const first = g.mandates[0]?.id ?? "";
  g = run(g, [[{ action: "gov-mandate-save", id: first, form: SAMPLE_MANDATE }, admin], [{ action: "gov-mandate-send", id: first }, admin], [{ action: "gov-mandate-sign", id: first }, SAMPLE_SIGNATORIES[0]!], [{ action: "gov-mandate-sign", id: first }, SAMPLE_SIGNATORIES[1]!], [{ action: "gov-call-new", mandateId: first }, admin], [{ action: "gov-mandate-new" }, admin]], at);
  const second = g.mandates[1]?.id ?? "";
  g = run(g, [[{ action: "gov-mandate-save", id: second, form: { values: { ...SAMPLE_MANDATE.values, title: "Water pumps, Kenya 2027", purpose: "Hand pumps for villages without safe water.", country: "Kenya", area: "Kitui", sector: "Water and sanitation", type: "Development", amount: "24000", fund: "Sample Water Fund (restricted)" }, rows: { benefits: [{ benefit: "Hand pump", unit: "pump", target: "12", benchmark: "1800" }] } } }, admin], [{ action: "gov-mandate-send", id: second }, admin], [{ action: "gov-mandate-sign", id: second }, SAMPLE_SIGNATORIES[1]!]], at);
  // Two due diligence files: one complete and approved, one opened and waiting.
  const p = partner ?? { id: "", name: "Sample Field Partner" }, f = funder ?? { id: "", name: "Sample Funder" };
  g = run(g, [[{ action: "gov-file-open", kind: partner ? "partner" : "other", refId: p.id, name: p.name }, admin], [{ action: "gov-file-open", kind: funder ? "funder" : "other", refId: f.id, name: f.name }, admin]], at);
  const done = g.files[0]?.id ?? "";
  // An MoU in force with the first organisation (so its file can be approved), and one with the second that waits for their signature.
  for (const [i, x] of g.files.slice(0, 2).entries()) {
    g = run(g, [[{ action: "gov-mou-new", kind: x.kind, refId: x.refId, name: x.name }, admin]], at);
    const mid = g.mous[g.mous.length - 1]?.id ?? "";
    g = run(g, [[{ action: "gov-mou-send", id: mid }, admin], [{ action: "gov-mou-sign", id: mid }, SAMPLE_SIGNATORIES[0]!], [{ action: "gov-mou-sign", id: mid }, SAMPLE_SIGNATORIES[1]!], ...(i === 0 ? [[{ action: "gov-mou-countersign", id: mid, names: "Sample Partner Director", on: at.slice(0, 10) }, admin] as [Record<string, unknown>, string]] : [])], at);
  }
  g = run(g, [
    [{ action: "gov-file-save", id: done, form: { values: { ...held("doc", DOCUMENTS), ...held("pol", POLICIES), "scr.org": at.slice(0, 10), "scr.people": at.slice(0, 10), "scr.lists": "UK, UN and US lists", "scr.result": "Clear", "bank.verified": at.slice(0, 10), "bank.how": "Bank letter and a call to a known number", "bank.by": admin, conditions: "Two instalments. A monitoring call every two weeks.", validMonths: "12" } } }, admin],
    ...Object.entries(allYes()).map(([question, answer], i): [Record<string, unknown>, string] => [{ action: "gov-answer", file: done, question, answer: i % 9 === 4 ? "unable" : answer }, admin]),
    [{ action: "gov-file-decide", id: done, result: "conditional" }, admin],
  ], at);
  return g;
}

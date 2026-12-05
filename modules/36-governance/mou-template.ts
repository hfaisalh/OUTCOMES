/**
 * mou-template.ts
 *
 * What it does: the template of a memorandum of understanding (DECISIONS 516, 517): who it is between, whose terms it is on, how long it stands, and its clauses, each with a default mutual wording that can be edited while the MoU is a draft.
 * Who calls it: mous.ts (the rules) and app/governance (the form and the drawn document). Depends on: forms.ts. Pure data.
 * Where the wording comes from: common practice in the sector for a relationship document that commits no money (purpose, no commitment to fund, confidentiality, data sharing by tier, safeguarding, financial crime, conduct, incidents, disputes, term), and the clauses of the agreements MWF shared.
 *
 * Rules:
 * - Rule: the default wording is mutual: the same duties on both sides. Nothing in it promises funding.
 * - Rule: a clause marked binding is meant to bind (confidentiality, data protection, and the clause that says which clauses bind). Every other clause states intent.
 * - Rule: THE WORDING IS A DRAFT. A solicitor confirms it before an MoU made from it is sent to another organisation.
 */

import type { Field, Template } from "./forms.js";

const f = (id: string, label: string, kind: Field["kind"] = "text", more: Partial<Field> = {}): Field => ({ id, label, kind, ...more });
const req = { required: true };

export const TERMS = ["Mutual (the default wording, the same duties on both sides)", "Ours (our wording, changed for this relationship)", "Theirs (the other organisation's own document)"] as const;
export const STARTED_BY = ["We started it", "They started it"] as const;
export const isTheirs = (terms: string | undefined): boolean => (terms ?? "").startsWith("Theirs");

export interface Clause { id: string; title: string; binding?: boolean; text: string }
export const CLAUSES: readonly Clause[] = [
  { id: "purpose", title: "Purpose and principles", text: "The parties wish to work together for the benefit of the people they serve. They will act in good faith, with respect for each other's independence, values and governance, and in line with the humanitarian principles of humanity, neutrality, impartiality and independence." },
  { id: "nofunding", title: "No commitment to fund", text: "This memorandum states how the parties intend to work together. It commits neither party to give or accept funding, or to deliver any project. Each project is agreed in its own funding agreement, which sets its budget, payments, reports and other terms. Where a funding agreement and this memorandum differ, the funding agreement governs that project." },
  { id: "roles", title: "Roles and contacts", text: "Each party names a main contact and tells the other when that person changes. Each party is responsible for its own staff, volunteers, partners and costs unless a funding agreement says otherwise. Neither party may act or sign on behalf of the other." },
  { id: "confidentiality", title: "Confidentiality", binding: true, text: "Each party keeps confidential all information received from the other that is marked confidential or would reasonably be understood to be, uses it only for the purpose of this memorandum, and shares it only with those of its people who need it and are bound to keep it confidential. This does not apply to information that is public, or that the law or a regulator requires to be disclosed. This clause continues for five years after this memorandum ends." },
  { id: "data", title: "Data protection and due diligence", binding: true, text: "Each party complies with the data protection law that applies to it. Due diligence is shared in tiers. Public information may be asked for at any time. The standing profile, including the names, nationalities and dates of birth of trustees and signatories for screening, is shared only once this memorandum is signed. An identity document is asked for only where a regulator or a bank requires it, with the reason given, is sent through a secure channel, and is deleted once the check is done. Personal data of the people served is shared only where needed to verify delivery, through a secure channel, and never published without consent." },
  { id: "safeguarding", title: "Safeguarding", text: "Each party keeps and applies a safeguarding policy that protects children and adults at risk, including protection from sexual exploitation, abuse and harassment, and briefs its staff, volunteers and partners on it. Each party tells the other within 24 hours of a safeguarding concern connected to joint work, without sharing identifying details by unsecured means." },
  { id: "crime", title: "Fraud, bribery, sanctions and counter-terrorism", text: "Each party has zero tolerance of fraud, bribery and corruption, and keeps controls against them. Neither party will make funds or resources available, directly or indirectly, to any person or body subject to sanctions or associated with terrorism. Each party screens its trustees, key staff, partners and suppliers against the sanctions lists that apply to it, keeps a record of those checks, and tells the other at once of a possible match connected to joint work." },
  { id: "conduct", title: "Conduct, neutrality and reputation", text: "Each party acts lawfully, treats people with dignity and without discrimination, and takes no part in party political activity in connection with joint work. Neither party will do anything likely to bring the other into disrepute, and each tells the other promptly of any matter likely to cause adverse publicity for either." },
  { id: "branding", title: "Names, logos and publicity", text: "Neither party uses the other's name, logo or figures in public without written consent, given for each use or set out in a funding agreement. Each may say that the parties work together. Images and stories of the people served are used only with informed consent and in a way that protects their dignity and safety." },
  { id: "incidents", title: "Incidents", text: "Each party tells the other in writing within 48 hours of any suspected fraud, loss, theft, diversion, serious misconduct or security incident connected to joint work, keeps a record of it, and shares the outcome of any investigation." },
  { id: "liability", title: "Liability", text: "Each party is responsible for its own acts and omissions. Neither party is liable to the other for costs or losses arising from this memorandum, except for a breach of the clauses that are stated to be binding." },
  { id: "disputes", title: "Disputes", text: "The parties will try to settle any disagreement by discussion between their signatories. If it is not settled within 30 days, they may refer it to mediation before taking any other step." },
  { id: "term", title: "Term, review and ending", text: "This memorandum takes effect when both parties have signed it and stands for the term stated above. The parties review it at least once a year. Either party may end it by giving 30 days' written notice. Ending it does not affect any funding agreement then in force, which continues on its own terms unless it is ended under its own terms." },
  { id: "binding", title: "Which clauses bind", binding: true, text: "The clauses on confidentiality and on data protection and due diligence, and this clause, are intended to be legally binding. Every other clause is a statement of intent and is not legally binding. This memorandum is governed by the law stated above." },
];

export const MOU: Template = [
  { id: "parties", title: "Parties and term", about: "Who it is between, whose wording it uses, and how long it stands.", fields: [
    f("startedBy", "Who started it", "choice", { options: STARTED_BY, ...req }), f("terms", "Whose terms", "choice", { options: TERMS, ...req }), f("years", "Stands for (years)", "number", req), f("law", "Governing law", "text", req),
    f("theirName", "The other organisation's registered name", "text", req), f("theirReg", "Their registration number and regulator"), f("theirAddress", "Their registered address", "long"), f("theirContact", "Their main contact (name and email)"),
    f("scope", "What the parties expect to work on together", "long"), f("theirRef", "Their document reference (when it is on their terms)"), f("theirSummary", "Main points of their terms, and anything that differs from ours", "long"),
  ] },
  { id: "clauses", title: "Clauses", about: "The default wording is mutual. Change a clause only where this relationship needs it; the document is drawn from what is written here. Clauses marked binding are meant to bind.", fields: CLAUSES.map((c) => f(`cl.${c.id}`, `${c.title}${c.binding ? " (binding)" : ""}`, "long")) },
];

// What a new MoU starts with.
export const defaultMouValues = (name: string): Record<string, string> => ({
  startedBy: STARTED_BY[0], terms: TERMS[0], years: "3", law: "England and Wales", theirName: name,
  ...Object.fromEntries(CLAUSES.map((c) => [`cl.${c.id}`, c.text])),
});

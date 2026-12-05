/**
 * templates.ts
 *
 * What it does: the form templates of Governance, as data (DECISIONS 515): the standing profile of an organisation, its governance protocol (who signs what), a due diligence file kept on another organisation, a board mandate and a call for proposal. Each is sections of fields and lists (forms.ts).
 * Who calls it: profile.ts, protocol.ts, files.ts, mandates.ts and calls.ts for the rules; app/governance for the screens. Depends on: forms.ts. Pure data.
 * Where the fields come from: the working papers MWF shared (due diligence form, partner profile, fund release checklist, call for proposal, funding agreements), the VerifiAid prototype (alignment checks, context risk, budget shares, documents checklist) and common sector practice. See docs/FUNDER-FUNDEE-JOURNEY.md.
 *
 * Rules:
 * - Rule (privacy, DECISIONS 515): no bank account number is kept. OUTCOMES does not move money; the profile records only that a bank letter is held, and a due diligence file records that the account was verified, by whom and how.
 * - Rule: a field id never changes once used, since saved forms are read by it. A field no longer wanted is taken out of the template and its saved value is simply not shown.
 */

import type { Field, ListDef, Template } from "./forms.js";

const f = (id: string, label: string, kind: Field["kind"] = "text", more: Partial<Field> = {}): Field => ({ id, label, kind, ...more });
const req = { required: true };

// --- Lists a person chooses from ---
export const CONTACT_ROLES = ["Main focal person", "Second focal person", "Finance", "Compliance", "Safeguarding lead", "Reports and media", "Signs agreements", "Approves payments"] as const;
export const LEGAL_STATUSES = ["Registered charity", "Non-governmental organisation", "Trust", "Foundation", "Company limited by guarantee", "Community organisation", "Individual implementer", "Other"] as const;
export const SECTORS = ["Food", "Non-food items", "Shelter", "Water and sanitation", "Health", "Education", "Livelihoods", "Orphan support", "Protection", "Other"] as const;
export const PROJECT_TYPES = ["Emergency", "Humanitarian", "Development", "Seasonal", "Mixed"] as const;
export const ROUTES = ["Open call for proposals", "Invited call (named organisations)", "Direct award to a known partner", "Standing framework partner"] as const;
export const RISK_APPETITES = ["Low: established partners, standard terms", "Medium: new partners with conditions", "High: hard context, closer monitoring"] as const;
export const RATING = ["1", "2", "3", "4", "5"] as const; // 1 low risk, 5 high risk
export const TRANSFER_ROUTES = ["Bank to bank", "Licensed money transfer service", "Cash or hand carried"] as const;

// --- The documents and policies an organisation holds ---
export interface Held { id: string; label: string; expires?: boolean; must?: boolean }
export const DOCUMENTS: readonly Held[] = [
  { id: "registration", label: "Registration certificate", must: true }, { id: "constitution", label: "Governing document (constitution or statute)", must: true },
  { id: "board", label: "List of trustees or board members", must: true }, { id: "ids", label: "ID of directors and signatories", must: true },
  { id: "accounts", label: "Latest audited or examined accounts", expires: true, must: true }, { id: "bankletter", label: "Bank letter confirming the account is in the organisation's name", must: true },
  { id: "annual", label: "Latest annual report" }, { id: "orgchart", label: "Organisation chart" }, { id: "insurance", label: "Insurance certificate", expires: true },
  { id: "strategy", label: "Strategic plan" }, { id: "reports", label: "Reports of earlier projects" }, { id: "localperm", label: "Permission to operate in the country of delivery", expires: true },
];
export const POLICIES: readonly Held[] = [
  { id: "finance", label: "Finance policy", must: true }, { id: "procurement", label: "Procurement policy", must: true }, { id: "safeguarding", label: "Safeguarding policy (children and adults at risk)", must: true },
  { id: "fraud", label: "Anti-fraud, bribery and corruption policy", must: true }, { id: "coi", label: "Conflict of interest policy", must: true }, { id: "complaints", label: "Feedback and complaints policy", must: true },
  { id: "data", label: "Data protection policy" }, { id: "whistle", label: "Whistleblowing policy" }, { id: "security", label: "Safety and security policy" },
  { id: "monitoring", label: "Monitoring and evaluation policy" }, { id: "hr", label: "Staff and recruitment policy" }, { id: "conduct", label: "Code of conduct" },
];
// A held item is three fields: held or not, its date, and (where it runs out) when.
const heldFields = (prefix: string, list: readonly Held[], dateLabel: string): Field[] => list.flatMap((h) => [
  f(`${prefix}.${h.id}`, h.label, "yesno", h.must ? req : {}), f(`${prefix}.${h.id}.date`, dateLabel, "date"), ...(h.expires ? [f(`${prefix}.${h.id}.until`, "Valid until", "date")] : []),
]);

// --- Declarations: `good` is the answer of an organisation with nothing to declare ---
export const DECLARATIONS: readonly { id: string; text: string; good: "yes" | "no" }[] = [
  { id: "investigated", text: "Has the organisation, a trustee or a senior manager been investigated for a financial or security matter?", good: "no" },
  { id: "sanctions", text: "Is the organisation, a trustee or a senior manager on any sanctions list?", good: "no" },
  { id: "political", text: "Does the organisation fund or take part in party political activity?", good: "no" },
  { id: "conflicts", text: "Are the conflicts of interest of trustees and senior managers declared and recorded?", good: "yes" },
  { id: "incidents", text: "Has a safeguarding or fraud incident been reported in the last three years?", good: "no" },
  { id: "accurate", text: "Do two authorised people confirm that this profile is accurate?", good: "yes" },
];

const people: ListDef = { id: "people", title: "Trustees and senior management", about: "At least the chair and the chief executive. Names are needed for screening.", max: 30, addLabel: "Add a person", columns: [f("name", "Name", "text", req), f("role", "Position", "text", req), f("since", "In post since", "date"), f("other", "Links to other organisations")] };
const contacts: ListDef = { id: "contacts", title: "Contacts", about: "Who another organisation writes to, by purpose. These are called into every call, agreement and request.", max: 20, addLabel: "Add a contact", columns: [f("role", "For", "choice", { options: CONTACT_ROLES, ...req }), f("name", "Name", "text", req), f("title", "Position"), f("email", "Email", "email", req), f("phone", "Phone")] };

// --- The standing profile of an organisation ---
export const PROFILE: Template = [
  { id: "identity", title: "Identity and registration", about: "Who the organisation is in law.", fields: [
    f("legalName", "Registered name", "text", req), f("workingName", "Working name"), f("legalStatus", "Legal status", "choice", { options: LEGAL_STATUSES, ...req }), f("regNumber", "Registration number", "text", req),
    f("regBody", "Registered with (the regulator)", "text", req), f("regCountry", "Country of registration", "text", req), f("established", "Established", "date"), f("address", "Registered address", "long", req),
    f("website", "Website"), f("countries", "Countries of operation", "long"), f("parent", "Parent organisation, if a branch"), f("mission", "Mission and main activities", "long"),
  ] },
  { id: "people", title: "People and contacts", about: "Who governs, who to write to.", fields: [], lists: [people, contacts] },
  { id: "finance", title: "Finance", about: "Size, sources and the audit. No account number is kept here.", fields: [
    f("currency", "Reporting currency"), f("yearEnd", "Financial year ends (day and month)"), f("income1", "Income last year", "number"), f("income2", "Income the year before", "number"), f("spend1", "Spending last year", "number"),
    f("largestFunder", "Share of income from the largest funder", "percent"), f("auditor", "External auditor or examiner"), f("bankName", "Bank (name and country only)"), f("transfer", "How funds are received", "choice", { options: TRANSFER_ROUTES }),
  ] },
  { id: "documents", title: "Documents held", about: "Tick what is held and give its date. A document that runs out says until when.", fields: heldFields("doc", DOCUMENTS, "Dated") },
  { id: "policies", title: "Policies held", about: "Tick what is held and when the board last reviewed it.", fields: heldFields("pol", POLICIES, "Last reviewed") },
  { id: "declarations", title: "Declarations", about: "Answered by the organisation about itself.", fields: [...DECLARATIONS.map((d) => f(`dec.${d.id}`, d.text, "yesno", req)), f("dec.detail", "Details of anything declared above", "long")] },
];

// --- The governance protocol: who signs what ---
export const PROTOCOL: Template = [
  { id: "rules", title: "Approval rules", about: "How many signatures a decision needs, by its amount. A mandate cannot be released without them.", fields: [f("currency", "Currency of the amounts", "text", req), f("reviewed", "Rules last agreed by the board on", "date")], lists: [
    { id: "signatories", title: "Who may sign", about: "The name must be the same as on the person's OUTCOMES account, so a signature can be matched to them.", max: 20, addLabel: "Add a signatory", columns: [f("name", "Name as on their account", "text", req), f("title", "Position", "text", req)] },
    { id: "bands", title: "Signatures needed, by amount", about: "Smallest first. Leave Up to empty on the last line, for anything larger.", max: 8, addLabel: "Add a band", columns: [f("upTo", "Up to (amount)", "number"), f("signatures", "Signatures", "number", req), f("note", "Who, in words")] },
  ] },
];

// --- A board mandate: one decision to spend ---
export const MANDATE: Template = [
  { id: "decision", title: "The decision", about: "What the board resolved.", fields: [
    f("title", "Title", "text", req), f("purpose", "Purpose, in a sentence or two", "long", req), f("meeting", "Date of the meeting", "date", req), f("minute", "Minute or resolution reference"),
    f("country", "Country", "text", req), f("area", "Area or region"), f("sector", "Sector", "choice", { options: SECTORS, ...req }), f("type", "Type of work", "choice", { options: PROJECT_TYPES, ...req }),
  ] },
  { id: "money", title: "Money and period", about: "How much, from which fund, and by when.", fields: [
    f("amount", "Amount approved (ceiling, all costs included)", "number", req), f("currency", "Currency", "text", req), f("fund", "Which fund pays (appeal, restricted or general)", "text", req),
    f("direct", "Least share for direct delivery", "percent", req), f("support", "Most for support and administration", "percent", req), f("start", "Earliest start", "date", req), f("end", "Latest end", "date", req),
  ], lists: [{ id: "benefits", title: "Benefits wanted", about: "What the money should buy, with a target and a benchmark price where one is known.", max: 30, addLabel: "Add a benefit", columns: [f("benefit", "Benefit", "text", req), f("unit", "Unit (household, child, pump)"), f("target", "Target number", "number"), f("benchmark", "Benchmark unit cost", "number")] }] },
  { id: "checks", title: "Alignment checks", about: "Every answer must be yes before the mandate can be sent for signature.", fields: [
    f("chk.objects", "Is it within the organisation's charitable objects?", "yesno", req), f("chk.values", "Does it fit the organisation's values?", "yesno", req), f("chk.nonpolitical", "Is it free of party political activity?", "yesno", req),
    f("chk.lawful", "Can the organisation lawfully fund work in this country (local rules, sanctions)?", "yesno", req), f("chk.safeguarding", "Can safeguarding requirements be met?", "yesno", req), f("chk.funds", "Are the funds available, or pledged in writing?", "yesno", req),
  ] },
  { id: "risk", title: "Context risk", about: "Each rated 1 (low) to 5 (high), for this country and this kind of work.", fields: [
    f("risk.political", "Political and security", "choice", { options: RATING, ...req }), f("risk.economic", "Economic (prices, currency, banking)", "choice", { options: RATING, ...req }), f("risk.social", "Social (acceptance, tensions)", "choice", { options: RATING, ...req }),
    f("risk.technical", "Technical (supply, access, communications)", "choice", { options: RATING, ...req }), f("risk.legal", "Legal and regulatory", "choice", { options: RATING, ...req }), f("risk.environment", "Environmental (weather, season, hazards)", "choice", { options: RATING, ...req }),
    f("risk.transfer", "How funds will reach the country", "choice", { options: TRANSFER_ROUTES, ...req }), f("risk.appetite", "Risk the board accepts", "choice", { options: RISK_APPETITES, ...req }), f("risk.notes", "Main risks and how they will be handled", "long"),
  ] },
  { id: "route", title: "Route and results", about: "How a partner will be found, and what the board wants back.", fields: [
    f("route", "Route", "choice", { options: ROUTES, ...req }), f("routeWhy", "Why this route", "long"), f("results", "Results wanted", "long", req), f("reportBack", "What is reported back to the board, and when", "long"), f("conditions", "Conditions set by the board", "long"),
  ] },
];

// --- A due diligence file kept on another organisation ---
export const DUE_FILE: Template = [
  { id: "received", title: "Documents received", about: "Tick what you hold from them, with its date.", fields: [...heldFields("doc", DOCUMENTS, "Dated"), ...heldFields("pol", POLICIES, "Last reviewed")] },
  { id: "screening", title: "Screening and bank check", about: "Record that each check was done, when, and what it found. Keep the report itself in your own files.", fields: [
    f("scr.org", "Organisation screened (sanctions and adverse media)", "date"), f("scr.people", "Trustees and signatories screened", "date"), f("scr.lists", "Lists used"), f("scr.result", "Result", "choice", { options: ["Clear", "Match resolved as false", "Possible match, open", "Positive match"] }),
    f("scr.note", "How any match was resolved", "long"), f("bank.verified", "Bank account verified on", "date"), f("bank.how", "How (bank letter, phone call to a known number)"), f("bank.by", "Verified by"),
    f("ref.taken", "Reference taken from another funder", "yesno"), f("visit", "Visit or call held on", "date"),
  ] },
  { id: "decision", title: "Conditions and decision", about: "What follows from the assessment.", fields: [
    f("conditions", "Conditions (instalments, monitoring, support)", "long"), f("plan", "Support or improvement plan agreed", "long"), f("validMonths", "Valid for (months)", "number"),
  ] },
];

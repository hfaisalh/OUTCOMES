/**
 * templates.ts
 *
 * What it does: the form templates of Governance, as data (DECISIONS 515): the standing profile of an organisation, its governance protocol (who signs what), a due diligence file kept on another organisation, a board mandate and a call for proposal. Each is sections of fields and lists (forms.ts).
 * Who calls it: profile.ts, protocol.ts, files.ts, mandates.ts and calls.ts for the rules; app/governance for the screens. Depends on: forms.ts. Pure data.
 * Where the fields come from: the working papers MWF shared (due diligence form, partner profile, fund release checklist, call for proposal, funding agreements), the VerifiAid prototype (alignment checks, context risk, budget shares, documents checklist) and common sector practice. See docs/FUNDER-FUNDEE-JOURNEY.md.
 *
 * Rules:
 * - Rule (privacy, DECISIONS 515): no bank account number is kept. OUTCOMES does not move money; the profile records only that a bank letter is held, and a due diligence file records that the account was verified, by whom and how.
 * - Rule (DECISIONS 516): each profile field is marked public (tier 1) or left for after an MoU (tier 2). No identity document is kept at all: tier 3 is a request made outside the profile, with a reason.
 * - Rule: a field id never changes once used, since saved forms are read by it. A field no longer wanted is taken out of the template and its saved value is simply not shown.
 */

import type { Field, ListDef, Template } from "./forms.js";

const f = (id: string, label: string, kind: Field["kind"] = "text", more: Partial<Field> = {}): Field => ({ id, label, kind, ...more });
const req = { required: true };
const pub = { tier: 1 as const }; // public: shared with a proposal (DECISIONS 516)
const reqPub = { required: true, tier: 1 as const };

// --- Lists a person chooses from ---
export const CONTACT_ROLES = ["Main focal person", "Second focal person", "Finance", "Compliance", "Safeguarding lead", "Reports and media", "Signs agreements", "Approves payments"] as const;
export const LEGAL_STATUSES = ["Registered charity", "Non-governmental organisation", "Trust", "Foundation", "Company limited by guarantee", "Community organisation", "Individual implementer", "Other"] as const;
export const ORG_TYPES = ["Local organisation", "National organisation", "International organisation", "Foundation or grant maker", "Faith or community organisation", "University or research body", "Other"] as const;
export const CORE_AREAS = ["Advocacy", "Economic development", "Education", "Emergency response", "Environment", "Health", "Human rights", "Humanitarian aid", "Development", "Social services", "Water and sanitation", "Orphan and child care", "Other"] as const;
export const POLICY_STATUS = ["Implemented", "Drafted", "In development"] as const;
export const DONOR_TYPES = ["Individual donors", "Donor organisations", "Governments and public bodies", "Companies", "Other"] as const;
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
  { id: "board", label: "List of trustees or board members", must: true }, { id: "ids", label: "ID of directors and signatories (held by you, shared only on request)", must: true },
  { id: "accounts", label: "Latest audited or examined accounts", expires: true, must: true }, { id: "bankletter", label: "Bank letter confirming the account is in the organisation's name", must: true },
  { id: "annual", label: "Latest annual report" }, { id: "accountsprev", label: "Audited accounts of the two years before" }, { id: "annualprev", label: "Annual reports of the two years before" }, { id: "orgchart", label: "Organisation chart" }, { id: "insurance", label: "Insurance certificate", expires: true },
  { id: "strategy", label: "Strategic plan" }, { id: "reports", label: "Reports of earlier projects" }, { id: "localperm", label: "Permission to operate in the country of delivery", expires: true },
];
export const POLICIES: readonly Held[] = [
  { id: "finance", label: "Finance policy", must: true }, { id: "procurement", label: "Procurement policy", must: true }, { id: "safeguarding", label: "Safeguarding policy (children and adults at risk)", must: true },
  { id: "fraud", label: "Anti-fraud, bribery and corruption policy", must: true }, { id: "coi", label: "Conflict of interest policy", must: true }, { id: "complaints", label: "Feedback and complaints policy", must: true },
  { id: "data", label: "Data protection policy" }, { id: "whistle", label: "Whistleblowing policy" }, { id: "security", label: "Safety and security policy" },
  { id: "monitoring", label: "Monitoring and evaluation policy" }, { id: "hr", label: "Staff and recruitment policy" }, { id: "conduct", label: "Code of conduct" },
  { id: "antidiscrimination", label: "Anti-discrimination policy" }, { id: "antiterror", label: "Anti-terrorism policy" }, { id: "media", label: "Media and communications policy" },
  { id: "psea", label: "Protection from sexual exploitation, abuse and harassment (PSEAH) policy" }, { id: "related", label: "Related party transactions policy" }, { id: "risk", label: "Risk management policy" },
];
// A held item is three fields: held or not, its date, and (where it runs out) when.
// Rule (DECISIONS 516): that a document or policy is held, and how far a policy has got, is public. The document itself is only ever sent after an MoU.
const heldFields = (prefix: string, list: readonly Held[], dateLabel: string): Field[] => list.flatMap((h) => [
  f(`${prefix}.${h.id}`, h.label, "yesno", h.must ? reqPub : pub), ...(prefix === "pol" ? [f(`${prefix}.${h.id}.status`, "Status", "choice", { options: POLICY_STATUS, ...pub })] : []),
  f(`${prefix}.${h.id}.date`, dateLabel, "date", pub), ...(h.expires ? [f(`${prefix}.${h.id}.until`, "Valid until", "date", pub)] : []),
  // Rule (DECISIONS 518): a paper issued by someone else is not uploaded. Its issuer and number, and a link to where the original is kept, are recorded; neither is public.
  ...(prefix === "doc" ? [f(`${prefix}.${h.id}.ref`, "Issued by, and its number")] : []), f(`${prefix}.${h.id}.link`, "Kept at (link)", "link"),
  // Set by OUTCOMES when it files an upload (DECISIONS 521), never typed: the file's ID in the store, and which version it is.
  f(`${prefix}.${h.id}.file`, "File ID in the store"), f(`${prefix}.${h.id}.ver`, "Version", "number"),
]);

// --- Declarations: `good` is the answer of an organisation with nothing to declare ---
export const DECLARATIONS: readonly { id: string; text: string; good: "yes" | "no" }[] = [
  { id: "investigated", text: "Has the organisation, a trustee or a senior manager been investigated for a financial or security matter?", good: "no" },
  { id: "sanctions", text: "Is the organisation, a trustee or a senior manager on any sanctions list?", good: "no" },
  { id: "political", text: "Does the organisation fund or take part in party political activity?", good: "no" },
  { id: "conflicts", text: "Are the conflicts of interest of trustees and senior managers declared and recorded?", good: "yes" },
  { id: "incidents", text: "Has a safeguarding or fraud incident been reported in the last three years?", good: "no" },
  { id: "litigation", text: "Is the organisation in any litigation now, as claimant or defendant?", good: "no" },
  { id: "terminated", text: "Has a funder ended a project early in the last three years?", good: "no" },
  { id: "accurate", text: "Do two authorised people confirm that this profile is accurate, knowing that false information ends any partnership discussion?", good: "yes" },
];

const people: ListDef = { id: "people", title: "Trustees and senior management", about: "At least the chair and the chief executive. Names and positions are public. Occupation, nationality and date of birth are for screening, and are shared only after an MoU. No identity document is kept here.", max: 30, addLabel: "Add a person", columns: [f("name", "Name", "text", reqPub), f("role", "Position", "text", reqPub), f("since", "In post since", "date", pub), f("occupation", "Occupation"), f("nationality", "Nationality"), f("dob", "Date of birth", "date"), f("other", "Links to other organisations")] };
const contacts: ListDef = { id: "contacts", title: "Contacts", about: "Who another organisation writes to, by purpose. These are called into every call, agreement and request.", max: 20, addLabel: "Add a contact", columns: [f("role", "For", "choice", { options: CONTACT_ROLES, ...reqPub }), f("name", "Name", "text", reqPub), f("title", "Position", "text", pub), f("email", "Email", "email", reqPub), f("phone", "Phone", "text", pub)] };

// --- The standing profile of an organisation ---
export const PROFILE: Template = [
  { id: "identity", title: "Identity and registration", about: "Who the organisation is in law, and what it does. All of this is public.", fields: [
    f("legalName", "Registered name", "text", reqPub), f("workingName", "Working name", "text", pub), f("legalStatus", "Legal status", "choice", { options: LEGAL_STATUSES, ...reqPub }), f("orgType", "Type of organisation", "choice", { options: ORG_TYPES, ...pub }),
    f("regNumber", "Registration number", "text", reqPub), f("regBody", "Registered with (the regulator)", "text", reqPub), f("regCountry", "Country of registration", "text", reqPub), f("established", "Established", "date", pub),
    f("address", "Registered address", "long", reqPub), f("website", "Website", "text", pub), f("social", "Social media accounts", "long", pub), f("countries", "Countries of operation", "long", pub),
    f("officesAbroad", "Offices outside the country of registration?", "yesno", pub), f("officeCountries", "Which countries, and whether an office or a partner delivers there", "long", pub), f("parent", "Parent organisation, if a branch", "text", pub),
    f("mission", "Mission and main activities", "long", pub), f("beneficiaries", "Who the organisation serves", "long", pub), f("memberships", "Memberships and networks (not the regulator)", "long", pub),
  ], lists: [{ id: "areas", title: "Core areas of work", about: "One line for each area, with the years of experience in it.", max: 13, addLabel: "Add an area", columns: [f("area", "Area", "choice", { options: CORE_AREAS, ...reqPub }), f("years", "Years of experience", "number", pub)] }] },
  { id: "people", title: "People and contacts", about: "Who governs, who to write to.", fields: [], lists: [people, contacts] },
  { id: "finance", title: "Finance and funders", about: "Size, sources and the audit. No account number is kept here.", fields: [
    f("currency", "Reporting currency", "text", pub), f("yearEnd", "Financial year ends (day and month)", "text", pub), f("income1", "Income last year", "number", pub), f("income2", "Income the year before", "number", pub), f("spend1", "Spending last year", "number", pub),
    f("budgetUsd", "Last year's budget in US dollars", "number", pub), f("auditor", "External auditor or examiner", "text", pub), f("largestFunder", "Share of income from the largest funder", "percent"), f("bankName", "Bank (name and country only)"), f("transfer", "How funds are received", "choice", { options: TRANSFER_ROUTES }),
  ], lists: [
    { id: "income", title: "Income by type of donor", about: "The shares should add up to 100.", max: 5, addLabel: "Add a type", columns: [f("type", "Type", "choice", { options: DONOR_TYPES, ...reqPub }), f("share", "Share", "percent", reqPub), f("where", "Where they are", "text", pub)] },
    { id: "funders", title: "Main funding organisations, now and before", max: 15, addLabel: "Add a funder", columns: [f("name", "Organisation", "text", req), f("project", "Project"), f("amount", "Amount (US dollars)", "number"), f("where", "Where")] },
  ] },
  { id: "capacity", title: "Capacity and record", about: "People, and what has been delivered. Public.", fields: [
    f("staffFull", "Full time staff", "number", pub), f("staffPart", "Part time staff", "number", pub), f("volunteers", "Volunteers", "number", pub), f("staffRoles", "Staff by role (for example: programmes 6, finance 3)", "long", pub),
  ], lists: [
    { id: "record", title: "Track record", about: "Major work, in and outside the country of registration.", max: 20, addLabel: "Add a line", columns: [f("sector", "Sector", "text", reqPub), f("years", "Years", "number", pub), f("project", "Project", "text", pub), f("budget", "Budget (US dollars)", "number", pub), f("where", "Country or region", "text", pub), f("partner", "Partner", "text", pub)] },
    { id: "largest", title: "Three largest projects so far", max: 3, addLabel: "Add a project", columns: [f("project", "Project", "text", reqPub), f("donor", "Funded by", "text", pub), f("budget", "Budget", "text", pub)] },
  ] },
  { id: "documents", title: "Documents held", about: "Tick what is held and give its date. A document that runs out says until when. No file is uploaded: give who issued it and its number, and a link to where the original is kept. A link is never in the public pack.", fields: [
    f("docStore", "Your document store (every link must start with this address)", "link", { hint: "For example the address of a shared drive kept for Amal Platform. Leave empty to allow any https link." }), ...heldFields("doc", DOCUMENTS, "Dated"),
  ] },
  { id: "policies", title: "Policies held", about: "Tick what is held and when the board last reviewed it.", fields: heldFields("pol", POLICIES, "Last reviewed") },
  { id: "declarations", title: "Declarations", about: "Answered by the organisation about itself.", fields: [...DECLARATIONS.map((d) => f(`dec.${d.id}`, d.text, "yesno", reqPub)), f("dec.detail", "Details of anything declared above", "long")] },
];

// --- The governance protocol: who signs what ---
export const PROTOCOL: Template = [
  { id: "rules", title: "Approval rules", about: "How many signatures a decision needs, by its amount. A mandate cannot be released without them.", fields: [f("currency", "Currency of the amounts", "text", req), f("reviewed", "Rules last agreed by the board on", "date")], lists: [
    { id: "signatories", title: "Who may sign", about: "The name must be the same as on the person's Amal Platform account, so a signature can be matched to them.", max: 20, addLabel: "Add a signatory", columns: [f("name", "Name as on their account", "text", req), f("title", "Position", "text", req)] },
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

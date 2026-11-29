/**
 * fields.ts
 *
 * What it does: the catalogue of what a donor report or feedback template may say (DECISIONS 350): the fields it can merge in, such as {{supporter}} and {{benefit}}, and the conditions that show or hide a section, such as {{#if behind}}. It also holds the invented sample gift that previews are drawn with, and the beneficiary details an organisation has switched on "In the donor report".
 * Who calls it: parse.ts and validate.ts (to know what is allowed), the Templates page (the field and condition palette and the preview) and the tests. Depends on: nothing. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: static lists in; `catalogue(extras)` gives the fields and conditions a template may use today.
 *
 * Rules:
 * - Rule (privacy): the catalogue never holds a donor's contact details, an ID number, a beneficiary's surname, a place or any sensitive child detail. A beneficiary detail the organisation switched on for the report is offered only if its name is safe, so a detail called "Full name", "Phone" or "Place" is never offered however it is switched.
 * - Rule: a template can only use a field or condition listed here. Anything else is refused with a plain message, so a report can never carry something the catalogue does not allow.
 * - Rule: the report link, the photo link and the giving link are made by OUTCOMES, never typed in, which is why they are the only fields that may sit in a link or image address.
 * - Rule (DECISIONS 355): exactly one field is a secret, the report password. It is made for each message, goes only into the message and the file, and is never written to a log, the change log, a timeline or a history.
 */

export interface FieldDef { id: string; label: string; what: string; sample: string; secret?: boolean }
export interface ConditionDef { id: string; label: string; what: string; sample: boolean }
export interface ReportField { id: string; label: string } // a beneficiary detail switched on "In the donor report"

// --- The fields ---
export const FIELDS: FieldDef[] = [
  { id: "supporter", label: "Supporter", what: "The donor's name as shown in the CRM", sample: "Sample Supporter A" },
  { id: "organisation", label: "Organisation", what: "The name of the organisation sending the report", sample: "Sample Foundation" },
  { id: "benefit", label: "Benefit", what: "What the gift pays for, such as Orphan Sponsorship", sample: "Orphan Sponsorship" },
  { id: "amount", label: "Amount", what: "The gift as a short phrase, such as GBP 20 a month", sample: "GBP 20 a month" },
  { id: "since", label: "Since", what: "The day the gift started, as DD/MM/YY", sample: "01/07/26" },
  { id: "project", label: "Project", what: "The project the gift went to", sample: "Aghosh Orphan Home" },
  { id: "partner", label: "Partner", what: "The partner delivering the work", sample: "Sample Care Partners" },
  { id: "progress", label: "Progress", what: "A sentence on what has been done so far", sample: "Enrolment, first term fees and school supplies are done (3 of 4 phases)." },
  { id: "percent", label: "Percent done", what: "How much of the work is done, such as 75%", sample: "75%" },
  { id: "next_due", label: "Next due", what: "The day the next step is due, as DD/MM/YY", sample: "15/12/26" },
  { id: "beneficiary_first_name", label: "Beneficiary first name", what: "The first name only, never a surname", sample: "Sample" },
  { id: "beneficiary_photo", label: "Beneficiary photo", what: "A link to the photo. Filled only if the organisation turns photos on", sample: "" },
  { id: "report_link", label: "Report link", what: "The link that opens the full report", sample: "https://reports.example.org/r/sample" },
  { id: "outcome_ref", label: "Outcome reference", what: "The reference of what the gift paid for, such as PMP-0007. A reference, never a place", sample: "PMP-0007" },
  { id: "completed_on", label: "Completed on", what: "The day the work was completed, as DD/MM/YY", sample: "28/11/26" },
  { id: "renew_by", label: "Renew by", what: "The last day the beneficiary's place is kept for the supporter, as DD/MM/YY", sample: "27/01/27" },
  { id: "grace_days", label: "Grace days", what: "The days a supporter has to catch up on a missed payment", sample: "15" },
  { id: "report_password", label: "Report password", what: "The password that opens the report page, made for each message. A secret: it is in the file until it is downloaded, then only its hash is kept", sample: "maple-river-stone-4827", secret: true },
  { id: "giving_link", label: "Giving link", what: "The link to the organisation's page where a donor can give again", sample: "https://giving.example.org/give" },
];

// --- The conditions ---
export const CONDITIONS: ConditionDef[] = [
  { id: "behind", label: "Payments are behind", what: "The latest payment has not arrived", sample: false },
  { id: "first_report", label: "First report", what: "This is the first report of the gift", sample: false },
  { id: "last_report", label: "Last report", what: "This is the last report: the gift has ended or its term is over", sample: false },
  { id: "has_photo", label: "Has a photo", what: "A photo is available and the organisation allows it", sample: false },
  { id: "with_password", label: "Password in this message", what: "The report page is protected by a password given in this message", sample: false },
  { id: "shared_outcome", label: "Shared outcome", what: "The gift is shared with other supporters, such as a pump or a house", sample: false },
];

// Rule (privacy): a beneficiary detail is offered only if its name does not point to who or where a person is. "name" covers every kind of name, because the first name is already a field.
export const UNSAFE_DETAIL = /name|surname|address|phone|mobile|telephone|e-?mail|passport|national|identity|id[ _-]?(no|number|card)|number of (id|pass)|nin\b|ssn|location|place|village|town|city|district|region|post ?code|zip|street|gps|coordinate|birth|dob|guardian|parent|father|mother|bank|account|health|medical|diagnos|religion|ethnic/i;

export const safeDetail = (f: ReportField): boolean => !UNSAFE_DETAIL.test(f.id) && !UNSAFE_DETAIL.test(f.label);

const detailId = (id: string): string => `beneficiary.${id.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "detail"}`;

// --- What a template may use today ---
export interface Catalogue { fields: (FieldDef & { extra: boolean })[]; conditions: ConditionDef[] }
export function catalogue(extras: ReportField[] = []): Catalogue {
  const own = extras.filter(safeDetail).map((e): FieldDef & { extra: boolean } => ({ id: detailId(e.id), label: e.label, what: "A detail switched on 'In the donor report'", sample: `(sample ${e.label.toLowerCase()})`, extra: true }));
  const seen = new Set<string>();
  const fields = [...FIELDS.map((f) => ({ ...f, extra: false })), ...own].filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
  return { fields, conditions: CONDITIONS };
}

// The sample gift the preview is drawn with. Invented, so no real donor or child is ever shown.
export const sampleValues = (extras: ReportField[] = []): Record<string, string> => Object.fromEntries(catalogue(extras).fields.map((f) => [f.id, f.sample]));
export const sampleFlags = (): Record<string, boolean> => Object.fromEntries(CONDITIONS.map((c) => [c.id, c.sample]));

# Data dictionary

What each field means. Names are generic and say what a thing means (DECISIONS 26). Each organisation can relabel them in its setup. The Salesforce column for each field is in the Salesforce preset (`modules/01-data-mapping/presets/salesforce.ts`).

## Vocabulary

| Generic term | Meaning | MWF and Salesforce word |
|---|---|---|
| Transaction | One thing that was given or paid, with one or more lines | Gift |
| Line | One part of a transaction: a fund and an outcome with an amount | Gift transaction designation line |
| Supporter | Whoever gave or paid | Donor |
| Fund | Where the money goes | Designation |
| Outcome | What is delivered. The routing key (DECISIONS 5) | Outcome Activity |
| Group | A centre, branch or region a transaction came through (DECISIONS 8) | Centre, Community Centre |
| Credit chain | The parties a gift is credited to besides the donor, nearest first, such as an agent, then a group, then an organisation above it (DECISIONS 44). Optional | Soft credit, Affiliation |
| Commitment | A recurring or instalment arrangement | Gift Commitment |
| Lookup list | Names for fund and outcome IDs, set once | Code book (SF META) |
| Funder | An organisation that pays for a proposal: a B2B funder, or one of the organisation's sister entities abroad (DECISIONS 414). Never the same as a partner | B2B partner, sister entity |
| Partner | The organisation on the ground that implements (DECISIONS 70). Exists only in OUTCOMES | Implementing partner |
| Proposal | What a funder agrees to pay for: items from its own price list (catalogue), quantities, payment terms. Changed only by amendments the funder approves (DECISIONS 414) | Proposal, grant |
| Payment term (tranche) | One expected payment of a proposal and exactly what it releases (units, or months of a living line) | Instalment of a grant |
| Account type | Organisation, Partner or Funder: who a person signs in for. Each type has its own roles (DECISIONS 421) | User type |
| Privilege | One thing a person may be allowed to do, always a permission the server checks. It belongs to one account type (DECISIONS 428) | Permission |
| Area (of the work) | One of seven parts of the work a role has a level in: Gifts, Assignment, Progress, Beneficiaries, Partners and projects, Proposals, Setup. The level is None, View, Edit or Delete, each including the ones before it (DECISIONS 433, 435) | Object permission |
| Super partner | A partner that runs its own OUTCOMES organisation and may hand the work on to its own partners. Gifts assigned to it are handed over to that organisation (DECISIONS 436) | |
| Link | What joins a funding organisation to its super partner: the partner here, the funder there. Made only by the platform administrator (DECISIONS 436) | |
| Role | A named set of privileges of one account type. The OUTCOMES administrator can change what a role holds; the Administrator always holds everything (DECISIONS 428) | Permission set |

## Transaction fields

| Field | Meaning |
|---|---|
| `reference` | Unique reference of the transaction. A repeat is flagged (DECISIONS 17) |
| `externalOrderId` | An order number from another system, such as a website |
| `batch` | The batch the transaction belongs to (DECISIONS 20) |
| `receivedDate` | When it was received. Required, YYYY-MM-DD. A date in the future is flagged |
| `transactionDate` | When it was made, if different. YYYY-MM-DD |
| `totalAmount` | Total, for reference only |
| `currency`, `legalEntity`, `division`, `campaign`, `representative` | Reporting details |

## Supporter and group

| Field | Meaning |
|---|---|
| `supporterId` | The supporter's ID in the source system |
| `supporterAltId` | An older or other ID |
| `supporterName` | Display name only. Contact details are never stored |
| `supporterType` | For example individual, or a group booked on their behalf |
| `group` | The group the transaction came through. When there is no individual supporter the report goes to the group (DECISIONS 8) |

## Price list and funder payments (DECISIONS 414, 505)

| Field | Meaning |
|---|---|
| `priceListId` (feed: `price_list_id`) | The CRM price list (catalogue) the gift sits on now. A catalogue only prices an item; the item is the same in every catalogue |
| `priceListWas` | The price list the gift sat on before it was moved in the CRM. Absent when it never moved |
| `proposalRef` (feed: `proposal_id`) | The proposal the gift pays, when the CRM sends one |
| `crmCatalogueId` (on a funder) | The ID of the funder's own price list in the CRM. A gift on it is the funder's payment |
| `arrivals` (in the proposals) | Funder payments that arrived from the CRM and are not counted on a proposal yet: `id` (the gift's line ID), `funderId`, `date`, `amount`, `currency`, `ref`, `payer` |

## Beneficiary: who entered it, and removed records (DECISIONS 508)

| Field | Meaning |
|---|---|
| `enteredBy` | `staff` or `partner`: who entered the record, and so who may remove it. Absent on older records, which are read as the partner's when they carry `partnerRef` |
| `kept` (in the register) | Removed records: out of every list, never deleted. Each holds the whole `record`, the `reason`, a `note`, `by`, `side`, `at`, and `opened` (who opened it, when and why) |
| `keptList` (sent to a page) | One line a removed record with nothing that says who the person is: `id`, `kind`, `reason`, `side`, `at`, `opened` (a count) |

## Rep (DECISIONS 463, 464, 504)

A rep is a person who brings gifts in: a field representative who collects a donor's money, or a call centre rep who enters the order. In the CRM a rep is a contact. Not every gift has one.

| Field | Meaning |
|---|---|
| `repId` (feed: `rep_id`) | The rep's contact ID in the CRM. Blank when the gift has no rep |
| `repName` (feed: `rep_name`) | Display name only. Contact details are never stored |
| `heldByRep` (feed: `held_by_rep`) | The rep collected the money and has not banked it yet. It counts as received |
| `reps` (saved setup) | The rep register of an organisation: `id`, `name`, `standing`, `firstSeen`. Filled from the gifts, never typed |
| `standing` | `trusted` or `caution`. Every rep is trusted; caution cannot be chosen until its rules are agreed |

## Transaction classification (always present, blank if no fit, DECISIONS 16)

Channel, Platform, Merchant, Type, Method, Mode, Frequency, Settlement. Frequency matters most: it drives the lifecycle (renewals, lapses). Raw values in the file are mapped once to master values (for example "Recurring Donation" to "Recurring").

## Commitments (recurring and instalments)

A transaction is a commitment when it has a schedule type or a commitment amount.

| Field | Meaning |
|---|---|
| `commitmentAmount` | Amount each period |
| `commitmentStart` | When it starts. Required for a commitment |
| `commitmentEnd` | When it ends. **Optional**: some run until stopped. If given, a real date not before the start |
| `scheduleType`, `period`, `interval`, `dayOfPeriod` | The schedule, for example Recurring, Monthly, every 1, day 15 |
| `commitmentType`, `commitmentForm` | Type of commitment, and whether it is written |
| `instalmentCount` | Number of instalments. Normally set in the product configuration of the platform that took the transaction, so it should come in the export (DECISIONS 18). A commitment without a count shows **Indefinitely**. A one-off keeps it blank |

## Lines

Lines arrive in one of three layouts (see the module README). Line fields for the one-row-per-line layouts:

| Field | Meaning |
|---|---|
| `lineFund`, `lineFundId` | Fund name, or its ID to be looked up |
| `lineOutcome`, `lineOutcomeId` | Outcome name, or its ID to be looked up |
| `lineAmount`, `lineQuantity`, `lineUnitPrice` | Amount, quantity (default 1), unit price. With no line amount the total is used |
| `lineIntention`, `lineLabel`, `lineNote` | Intention (for example Sadaqah), a label such as a dedication, a note |

For `lines-column` sources, `linesData` holds the packed lines and `lineCount` the number the source says there are. The preset reads them.

## Issues

Each issue has the source row (header is row 1), the reference, an optional line number, a code and a plain message. Issues never block an import.

| Code | Meaning |
|---|---|
| `missing_reference` | No reference |
| `duplicate_reference` | The reference is already used on an earlier row |
| `bad_date` | Received date missing (when required) or not a real YYYY-MM-DD date, or another date is filled but not valid |
| `future_date` | The received date is in the future, probably a typo |
| `missing_supporter` | No supporter ID (when required) |
| `amount_mismatch` | Lines do not add up to the total. Only for `lines-column` sources, and skipped when the upload holds only some lines of each transaction |
| `line_problem` | Lines empty, unreadable, or the line count does not match |
| `unknown_id` | A fund or outcome ID is not in the lookup list, or a required one is missing |
| `missing_required` | A required field or required custom field is blank |
| `missing_start_date`, `end_before_start` | Commitment dates |
| `inconsistent_rows` | Rows of one transaction (one-row-per-line) disagree on supporter, date, group or currency |

## Auto-matching of columns

A column is matched in this order: (1) the preset's exact column name, if a preset is used, (2) by name, meaning its name ignoring case, spaces and punctuation equals a field's label, key or a known alias (shown as "by name" so staff can check it), (3) known contact and bank columns are dropped with a reason. Nothing is guessed from partial names. Aliases live in `field-hints.ts`.

## Setup (saved per data source, per organisation)

| Part | Meaning |
|---|---|
| `presetId`, `layout` | The source preset (or none) and how lines are laid out |
| `requiredFields` | Fields the source must supply, set per organisation |
| `feedbackItemsOnly` | The upload holds only some lines of each transaction, so totals are not checked |
| `mapping` | For each source column: map to a field, drop, or leave unmapped |
| `customFields` | Extra fields. **Manual**: staff fill them in. **Calculated**: a rule fills them (copy, concat, starts_with, value_map) |
| `valueMaps`, `masterValues` | Raw value to master value per field, and the master values on offer |
| `labels` | The organisation's own wording for fields |
| `lookups` | Fund and outcome names by ID |

## MWF reference prefixes

| Prefix | Meaning |
|---|---|
| `EVO-` | The donation was taken at an event. Example shape: EVO-707-001 |

Other prefixes are added here as MWF confirms them.

## Work orders (Module 1c)

A work order is one instruction token: deliver this line and report back to this supporter.

| Field | Meaning |
|---|---|
| `key` | `transactionRef:lineId`. Unique, so a line never makes two work orders |
| `itemId`, `itemName` | The CRM item. The CRM says whether it needs feedback |
| `categoryId` | Set in OUTCOMES. Empty while unrouted. `default` when the organisation has no categories |
| `status` | `unrouted`, `ready`, `in_progress`, `delivered`, `reported` |
| `site` | Where the gift came from, as a country code (GB, US, NO, or a new site as written). Absent when not known. A label only: it changes nothing about how the gift is handled (DECISIONS 261) |
| `prior` | What the plan already paid before it reached this system: `match` (`found` or `ambiguous`), `count`, `first`, `last`, `total`, `opening`. A summary only. Refreshed at each import. Never counted in what a gift has paid or funded here (DECISIONS 269) |
| `carriedOver` | `true` when the plan was carried over from a previous website (DECISIONS 264). Refreshed with the plan facts at each import. Gifts of such a plan carry a note to check the item the migration chose |
| `subscriptionId`, `instalmentNumber`, `instalmentCount` | The recurring plan the line belongs to, which instalment, and how many (a number or Indefinitely) |
| `supporterId`, `supporterName` | The CRM id and a display name only |

The feed columns are listed in `docs/CRM-FEED-SPEC.md`.

## Categories and their framework (Module 2)

An item belongs to one **category** (for example Sponsorship or Transactional). The category has properties, and one of them is its **framework**: the settings that decide the flow of every order in the category (DECISIONS 40).

| Field | Meaning |
|---|---|
| `id`, `name` | Stable id (made from the name) and the name staff see |
| `keywords` | Words that suggest this category when found in a CRM item's name |
| `framework.unit` | What one delivery is, for example child, pump, animal |
| `framework.cycle` | How often the donor hears back: monthly, quarterly, half_yearly, annual, on_delivery |
| `framework.reportType` | The report the donor receives |
| item map | `{ CRM item id: category id }`. An item not in the map is unrouted |

## Parts (decision 51)

| Field | Meaning |
|---|---|
| `bundleQty` (work order, feed line) | Parts of the item in the bundle the line was bought as. Absent on a work order means 1. Comes from the CRM's bundle configuration through the Catalogue prices export |
| `periodCount` (work order, feed line) | For a one-off payment: the months it covers, the item's instalment plan length from the Catalogue prices export. Absent means one period. Decision 64 |
| parts | `bundleQty` x `quantity`. The base for units. Months are added later by the category (a sponsorship counts months, a water pump does not) |

## Cluster (DECISIONS 161, 162)
A cluster is a part of a gift project's distribution: a school, a university, a home, a region, or a sub cluster inside one (a faculty, a department, a classroom). Stored on the gift project as `clusters`.

| Field | Meaning |
|---|---|
| `id` | Permanent identifier made from the name |
| `name` | What it is called here. Used once among the clusters inside the same cluster |
| `label` | What kind of thing it is (Home, Faculty, Classroom). Free text, suggested from its brothers and sisters |
| `parentId` | The cluster it sits in. Empty for a master cluster |
| `place` | Where it is |
| `capacity` | The total number of places. Set on a master cluster only. Sub clusters show an even share of it as a guide, never a limit |
| `status` | Active or closed |
| `roles` | The people it needs, for example Principal or Warden. Who holds them comes with the beneficiary register |
| `levelId` | Older projects only: the level it was in. Read into `label` and then dropped |

## Beneficiary (DECISIONS 163)
A person or household that receives what a gift delivers. Stored on the organisation's setup as `beneficiaries` (`records` and `counters`).

| Field | Meaning |
|---|---|
| `id` | Permanent ID with the kind's prefix: PRS for a person, HH for a household. A number is never reused |
| `kind` | `person` or `household`. Never changes |
| `name` | A person's name, or a household's family name. Names are compared ignoring case, punctuation and spaces |
| `status` | Active or inactive. An enrolled record is made inactive, not removed |
| `area` | A village or district. Not a full address. Contact details are not kept |
| `locationId` | The checked place the area was chosen from, `osm:N123` (source and its id). Absent when the area is only typed (DECISIONS 274) |
| `dob` | A person's date of birth, YYYY-MM-DD, or empty. With the name it decides whether two records are the same person |
| `gender` | Person: female, male, or empty |
| `guardian` | Person: the parent or guardian's name |
| `guardianRelation` | Person: the guardian's relation to the child (mother, uncle, grandmother) |
| `placeOfBirth` | Person |
| `idNumber` | Person: national ID or B-form number, spaces removed. The same number is the same person, whatever the name |
| `fatherStatus`, `motherStatus` | Person: living, deceased, or empty when not known |
| `eligibility` | Person: the admission decision: ready (prepare for enrolment), review (needs management consent or further review), declined (cannot offer a place), or empty when not checked |
| `eligibilityNote` | Person: the reason, in a few words |
| `priority`, `priorityNote` | Person: true goes to the front of the waiting list, and why. Between people with priority, first come first served (DECISIONS 247) |
| `targetProjectId`, `registeredOn` | Person: the project they are meant for, and the date they were put in the register. With a target project, admission is decided by completeness and they join that project's waiting list, first in first out by `registeredOn` then ID (DECISIONS 246) |
| `partnerId`, `partnerRef` | The partner that gave the record, and that partner's own ID for it. For a sponsorship benefit the partner's room is the units of its own approved enrolled children (DECISIONS 183) |
| `memberIds` | Household: the IDs of the persons in it |
| `size` | Household: how many people, when the persons are not listed |
| `notes` | Free text |
| `sample` | True when made by the sample setup (DECISIONS 168). Enrolments, projects and partners made by it are marked in the same way (a partner by a reference starting SAMPLE-) |

## Enrolment (DECISIONS 167)
A beneficiary placed in a cluster of a project for one benefit. Stored on the organisation's setup as `enrolments` (`records` and a `counter`).

| Field | Meaning |
|---|---|
| `id` | Permanent ID, for example EN-0001. Never reused |
| `beneficiaryId` | The beneficiary, from the register |
| `giftProjectId` | The project |
| `clusterId` | The cluster or sub cluster of that project |
| `itemId` | The benefit: a CRM item |
| `role` | A role the cluster lists (Principal, Warden), or empty for an ordinary beneficiary. A role holder does not count towards capacity |
| `status` | Active or ended. An ended enrolment is kept |
| `since`, `endedOn` | Dates, YYYY-MM-DD |
| `auto` | true when the enrolment was made by itself from the project's waiting list (DECISIONS 246). On the project, `enrolAuto` is the setting that turns that on |

## Type features: who receives and who comes first (DECISIONS 166)
| Field | Meaning |
|---|---|
| `receiver` | `person` (the person themselves), `household`, `list` (a list of people), `none` (a community or institution), or empty. Older saved values `group` and `institution` read as household and none |
| `first` | `beneficiary` (enrolled first, waits for a sponsor) or `gift` (the gift creates the outcome, recipients come after) |

## Assignment (DECISIONS 170)
Which partner a gift was assigned to. Stored on the organisation's setup as `assignments` (`records`), apart from the gifts so they can be reset.

| Field | Meaning |
|---|---|
| `key` | `sub:` and the subscription id for a recurring gift (all its payments are one assignment), or the line id for a one-off payment (DECISIONS 172, 173) |
| `partnerId` | The partner it was assigned to |
| `giftProjectId` | The project the gift belongs to, empty when it has none |
| `itemId` | The benefit |
| `parts` | The units it takes from the partner's room |
| `how` | `auto` (the workflow assigned it) or `manual` (a person chose or confirmed it) |
| `at` | When, as an ISO time |

## Placement (DECISIONS 175)
Where an assigned gift went. Stored on the organisation's setup as `placements` (`records` and a `counter`), apart from the gifts so they can be reset.

| Field | Meaning |
|---|---|
| `key` | The assignment: `sub:` and the subscription id for a recurring gift, or the line id for a one-off payment |
| `kind` | `place` (it filled an open place) or `outcome` (it created an outcome) |
| `enrolmentId` | The place filled, which is an enrolment. Empty for an outcome |
| `outcomeRef` | The outcome created, for example OUT-0001, never reused. Empty for a place |
| `giftProjectId` | The project the place or outcome belongs to |
| `itemId`, `parts` | The benefit, and the units the gift put in the place |
| `how` | `auto` or `manual` (a person chose the place) |
| `at` | When the placement started, an ISO time |
| `to` | The day it ended, YYYY-MM-DD. Absent while it holds the place (DECISIONS 186) |
| `endReason` | Why it ended: `paused`, `cancelled`, `completed` (the plan), `child-left`, `released` (the gift left scope), `moved`, `taken-back`. An ended placement is kept as history |

## Item units per beneficiary (DECISIONS 188)
Stored on the organisation's setup as `itemUnits`, by CRM item id.

| Field | Meaning |
|---|---|
| `itemUnits[itemId]` | The units that make one whole beneficiary of this benefit: 3 for an orphan shared by donors, 1 for a scholarship. A whole number from 1 to 20. Absent: the workflow's `unitsPerBeneficiary` |


## Batches (DECISIONS 203)

| Field | Meaning |
|---|---|
| `batch` (on an assignment) | The partner's batch the assignment belongs to. Numbered per partner from 1. A new one starts after every `batchSize` assignments. Never changes once given |
| `batchSize` (on a partner) | How many work orders make one batch for that partner. 10 when empty |
| covered | A work order that has an active place (a child enrolled for it) or an outcome made for it |

## Parked outcomes (DECISIONS 209)

| Field | Meaning |
|---|---|
| `id` (on a parked outcome) | STK-0001, permanent, never reused |
| `partnerId`, `giftProjectId`, `clusterId`, `itemId` | The partner that will deliver it, and the project, cluster and benefit it is parked in |
| `name` | What the partner calls it, for example the village or the site |
| `stockId` (on a placement) | The parked outcome an outcome took. Absent when the outcome was made new from the gift |


## Partner cost (DECISIONS 280)

| Field | Meaning |
|---|---|
| `id` | PC-0001, permanent |
| `partnerId` | The partner that recorded it |
| `date` | When it was spent, YYYY-MM-DD |
| `category` | Administration, Staff, Marketing, Media, Travel, Equipment or Other |
| `amount`, `currency` | Above zero, 2 decimals; 3 capital letters. Never added across currencies |
| `projectId` | The project it was for, empty for the partner's work in general |
| `note` | A few words |
| `by`, `at` | Who recorded or last changed it, and when |

## itemTimelines (DECISIONS 316)
Per item id, an optional `days`: the days a gift of that benefit has to be fulfilled, counted from the start of its journey. Absent: the default (90). The workflow, not the item, says when the journey starts (full payment when it releases only when fully paid, else the first payment) and which stage counts as fulfilled (`fulfilled` on the workflow: allocated, delivered or complete).

## Template (DECISIONS 350)
Kept in the saved setup as `templates: { records, counter }`. Made once for the organisation; a workflow uses one later.

| Field | Meaning |
|---|---|
| `id` | TPL-0001, permanent, never reused |
| `name` | What staff call it, used once in the organisation (capitals ignored), up to 80 characters |
| `kind` | `report` (progress to the donor), `reminder` (a note about payments, added to a report) or `feedback` (asking how it went) |
| `subject` | One line of plain text that may use fields, up to 150 characters |
| `html` | The email as cleaned HTML, up to 200 KB. It may use `{{fields}}` and `{{#if condition}}` sections |
| `version` | 1 at the start, up by one on every change, so an old send can be traced to the wording it used |
| `updatedAt`, `updatedBy` | When and by whom it was last saved |
| `starter` | Set when it was made from a starter template (its key, such as `sponsorship-report`; the nine keys are in `modules/22-templates/starters/index.ts`), so it can be reset to it and found as a workflow's default |

**Fields a template may use:** supporter, organisation, benefit, amount, since, project, partner, progress, percent, next_due, beneficiary_first_name, beneficiary_photo, report_link, giving_link, outcome_ref (a reference such as PMP-0007, never a place), completed_on, renew_by, grace_days, and `beneficiary.<detail>` for a detail switched on "In the donor report" with a safe name. **Conditions:** behind, first_report, last_report, has_photo, shared_outcome (with `#if` or `#unless`). No contact detail, ID number, surname or place is ever a field.

## Template choices of a workflow (DECISIONS 351)
Three optional fields on a workflow (the saved framework template). A workflow that has none uses the default picked from what it is (`modules/22-templates/defaults.ts`).

| Field | Meaning |
|---|---|
| `reportTemplate` | The ID of the template used for the workflow's report (kind `report`). Absent: the default |
| `reminderTemplate` | The ID of the template used for the missed payment reminder (kind `reminder`). Absent: the default for a gift paid again and again, none for a gift paid once |
| `feedbackTemplate` | The ID of the template used for the feedback request (kind `feedback`). Absent: the default Feedback request, none if the workflow switched feedback off |

A choice that points at a template that was removed, or one of the wrong kind, is ignored and the default is used.

## Communication instruction (DECISIONS 352)
Kept in the saved setup as `outbox: { records, settings }`. One message OUTCOMES asks a mailing system to send to a donor. OUTCOMES sends nothing itself yet.

| Field | Meaning |
|---|---|
| `id` | Made from the kind, the gift and the round or day (`report:sub:601:2`, `reminder:sub:601:2026-11-19`, `released:...`, `renewal:...`, `feedback:L20`, `continue:L20`), so building twice never makes a second one |
| `kind` | `report`, `reminder`, `released`, `renewal`, `feedback` or `continue` |
| `sendDate` | The day it is due, YYYY-MM-DD |
| `donorId`, `donorName` | The CRM donor ID and the display name only |
| `email` | Always empty on the message. Filled into the file at download only when the organisation keeps donor email (DECISIONS 355); otherwise the organisation's own system finds the address from the donor ID |
| `giftKey`, `benefit` | The gift (`sub:` and the subscription ID, or the work order) and what it pays for |
| `templateId`, `templateName`, `templateVersion` | The template used, as it was when the message was built |
| `subject` | The subject, already merged |
| `reportToken`, `reportLink` | An unguessable token (24 random bytes) and the link made from it and the report page address in the settings. Never in the change log, never shown to a partner |
| `fromProfile`, `replyToProfile` | The registered sender, filled by the sending rules (a later step). Empty now |
| `status`, `statusAt`, `statusNote` | `queued`, `exported`, `sent` or `failed`, when it last changed, and what a person or a results file said |
| `round` | A repeating report: which round |
| `flags` | The conditions true when it was built: behind, first_report, last_report, has_photo, shared_outcome |
| `mergeValues` | The value of every field of the template catalogue for this gift as it was when built. Display name and first name only, never a contact detail, a surname, a place or an ID number |
| `builtAt` | When it was made |
| `access` | How the report page of the message is protected and who opened it (DECISIONS 355). See Report access below |

**The file's columns:** the fixed ones, then each other field of the template catalogue, then `if_<condition>` as yes or no. `benefit` and `report_link` appear once.

**Settings** (`outbox.settings`): `baseUrl` (where the report page lives, https), `givingUrl` (where a donor can give again, https), `organisation` (the name signed in messages), `protection` (`code`, the default, or `password`) and `keepDonorEmail` (off by default). **The file's columns** are fixed and listed in `modules/23-outbox/file.ts`.

## Timeline event (DECISIONS 353)
Not stored: built each time from the records and the change log (`modules/24-timeline`). One event is one thing that happened to a gift, a beneficiary or an outcome. Shown on a History tab of the gift and beneficiary windows (DECISIONS 354); the tab chosen is kept in memory only while the window is open (`state.winTabs`).

| Field | Meaning |
|---|---|
| `id` | Stable and made from the record (for example `asg:sub:601`, `cnf:<key>:<time>`), so a step in a record and in the log is one event |
| `at` | When: an ISO time, or a day when only the day is known (an allocation's end, a payment) |
| `who` | A person's display name, a partner's name, or "the system". Empty when not known: it is never guessed |
| `stage` | register, gift, payment, assignment, confirmation, allocation, delivery, review, report, complete, feedback, communication, release or renewal |
| `text` | What happened, in plain words |
| `status` | One or two words ("Rejected", "Sent", "Taken back"), shown as words as well as colour |
| `tone` | ok, bad or info, only for the colour of the status |
| `link` | What to open: a gift, beneficiary, outcome or partner. Never the page the event is already on |
| `source` | `record`, or `log` when the record is gone and the change log remembers it |

**Change summary** (what the server gives from the change log, `modules/24-timeline/summary.ts`): `at`, `by`, `action`, `section`, `key`, `change` (added or removed) and `fields`, a short list of named facts for that section. Never a whole record, a beneficiary's details, a donor's name or the words of a message.

**History read:** `GET /api/outcomes?history=["key", ...]` (up to 60 keys, each up to 120 characters) gives the summaries of the logged changes of those keys, newest first, at most 300. Same permission as any read of the outcomes; a partner never gets it.

**Partner History read:** `GET /api/outcomes?history=gift:<key>` or `beneficiary:<id>` on a partner's own sign-in gives `{ history: { kind, id, events } }`, the timeline events of one gift assigned to that partner or one beneficiary it gave, built from its own slice (`modules/24-timeline/partner.ts`). `who` is "the organisation" or empty, never a person. Anything else is a 404.

## Report access (DECISIONS 355)
Kept on the message (`outbox.records[].access`) in the saved setup. A staff screen is given the counts and the latest ten tries, never a secret.

| Field | Meaning |
|---|---|
| `passwordHash` | The report password hashed with the accounts' scheme (`scrypt$salt$hash`). Empty when the message has no password. Never sent to a screen |
| `passwordPlain` | The readable password (three words and four digits) until the file carrying it is downloaded, then empty. Never sent to a screen. The same value is in `mergeValues.report_password` until then |
| `revokedAt` | When the link was switched off, empty while it works. A switched-off link reads as one that never existed |
| `code` | The emailed one-time code while one is out: a keyed `hash`, `expiresAt` (ten minutes) and `tries` (five). Never sent to a screen |
| `log` | The latest 60 tries, each only `at` and `outcome` (`opened`, `wrong`, `locked`, `revoked`, `reissued`, `code-sent`). No address, no browser |
| `opened`, `lastOpenedAt` | How many times the report was opened and when last, kept apart from the log |
| `reissued` | How many times a new link was made |

**The link:** `<report page address>/r/<organisation id>/<token>`. The token is 24 random bytes, 32 characters. **Donor email:** `donorEmails` in the saved setup, CRM donor ID to address, kept only while "Keep donor email" is on. Never in a work order, a list, the change log or a reply; shown masked to staff who may change settings.


## Sender and sending rule (DECISIONS 356)

| Field | Meaning |
|---|---|
| Sender: label, name shown, address, confirmed | An address the organisation sends from. Confirmed is the organisation's own tick that it may send. |
| Rule: kinds, benefit, from, name shown, reply to, to | Which sender, reply-to and "to" a kind of message (and optionally one benefit) uses. Empty kinds or benefit means all. The first rule that fits wins. |

## Email settings (DECISIONS 357)

| Field | Meaning |
|---|---|
| enabled | The organisation's own switch for sending from OUTCOMES. Off by default. |
| host, port, secure, username | The organisation's mail server (SMTP). |
| secretName | The name of the host setting that holds the password (starts with EMAIL_). The password itself is never saved in OUTCOMES. |

## Chosen benefit (DECISIONS 384)

`crmItem` is the CRM item a gift was given under when a person chose its benefit in OUTCOMES; the gift's item is then the chosen one.

## Continuation (DECISIONS 383)

A new recurring plan that a person says carries on an earlier one. The saved gift takes the earlier plan ID; `crmSubscriptionId` keeps the CRM's own; `notContinuing` remembers a No.

## Run by (a cluster's partner, DECISIONS 373)

The partner that runs a top cluster (an institute). Sub clusters follow it. It decides where gifts go and who may see an enrolment. The record's "given by" partner (its home partner) is a different thing: who registered the beneficiary and may edit it.

## Takes place at, Delivered at, Benefits received (DECISIONS 375)

**Takes place at:** the institute (a top cluster) another cluster happens inside. **Delivered at:** the institute an outcome was delivered at. **Benefits received:** what one institute has now, by benefit and delivering partner, with a reference value from the payments received.

## Where a gift came from (DECISIONS 386)

| Field | Meaning |
|---|---|
| `orderNo` (work order), `order_no` (feed) | The CRM's order number. Another system's copy of the same gift is recognised by it. Filled quietly on gifts saved before it was kept |
| `source` (work order and feed) | The preset that made it when not the CRM, for example `salesforce`. Absent: the CRM. A file can only call gifts of its own source missing |
| `itemCatalogue` (saved setup) | Every item of the CRM catalogue, code and name only, kept at each upload (DECISIONS 387) |
| `sfChoices` (saved setup) | What each Salesforce benefit became at the last upload (DECISIONS 388) |

## Payment rules (DECISIONS 395, 399)

`payRules` in the saved setup holds only what an organisation changed. The usual value applies otherwise (`modules/04b-commitments/pay-rules.ts`).

| Field | Meaning | Usual |
|---|---|---|
| matchDays | A new plan first paid within this many days of the missed payment may carry the old one on | 45 |
| holdDays | A cancelled plan keeps its place this many days past its expected payment | 7 |
| orderDays | Uploaded gift with the CRM's order number and a date this close is the same gift | 7 |
| alikeDays | Same item and price this close is held as a possible copy | 3 |
| minGap, maxGap | Monthly payments are this far apart | 20, 95 |
| activeDays | A plan read from payments is active if paid this recently | 45 |
| monthsHeld | A single payment worth this many months is held | 3 |
| maxQuantity | A larger quantity on a line is held | 24 |
| joinParts | Same-day parts that add up to the monthly amount are one payment | on |
| stallGifts | Stalled gifts are not offered a partner, and every late payment gets a reminder | off |

## Stalled gift (DECISIONS 394, 399)

A recurring gift whose next payment is more than the grace days late, only while `stallGifts` is on. Worked out each time, never saved.

## Message status (DECISIONS 399)

`queued` reads **Created** on screen: the message is made but not sent. Then `exported`, `sent` or `failed`. A gift's History event carries `message` (the instruction ID) so the message can be shown.

## Joined same-day parts (DECISIONS 392)

`transaction_ref` holds every part's reference ("DD-1 + DD-1A"); the line keeps the first part's ID.

## Same donor (DECISIONS 403)

| Field | Where | Meaning |
|---|---|---|
| donorMatches | Organisation settings | One entry for each Salesforce donor number that may be a CRM donor: both names and numbers, shared orders (current and old website), how the names compare, whether email, phone and postcode agree (never the details), other CRM donors pointed to, and the answer with its time, whether the rule made it, and whether a person undid it |
| autoDonors | Payment rules | Join clear same-donor matches without asking. On unless switched off (DECISIONS 405) |
| sfDonor | Work order | The Salesforce donor number, kept when the gift moved to the CRM donor, so the move can be undone |
| orgProfile | Organisation settings | The organisation's own details (DECISIONS 452): `legalName`, `regNumber` (charity or company number), `country`, `currency` (three letters, the currency most gifts arrive in), `careEmail` and `carePhone` (the donor care team's shared contact, never a person's own), `website`, `logo` (a small picture kept as text, at most about 200 KB). Empty fields are not kept |
| orgName | Organisation settings | The name people know the organisation by. Set when the organisation is made, and since DECISIONS 452 changed by its own administrator on the Profile card |

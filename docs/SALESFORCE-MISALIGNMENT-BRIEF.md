# Salesforce misalignment brief

For Faisal, and through him the Salesforce and CRM developers. Started 04/12/2026. **Version 0.1: what is confirmed so far, and the plan for the deep dive.** It grows as Salesforce is read.

## 1. The aim

Salesforce, the MWF CRM and OUTCOMES must speak to each other: sync, and feed each other data. That only works when every field or node in one connects to a field or node in the others. Where a field in one system carries a rule or sets something off, the other two have to know, or the end result is incomplete.

Each system may do a task its own way. All roads have to lead to the same end result.

This brief lists where they do not line up today, what that causes, and which system should change.

## 2. How to read the findings

| Mark | Meaning |
|---|---|
| **Confirmed** | Read in Salesforce's own setup, its code, or its data |
| **Seen in data** | Seen in exported files, not yet traced to the setup or code that causes it |
| **To read** | On the list for the deep dive. Not looked at yet |

Nothing here is a guess presented as a fact. Where we infer, it says so.

## 3. Findings so far

Findings 1 to 16 are set out in full in [SYSTEMS-COMPARISON.md](SYSTEMS-COMPARISON.md) section 3, with the crosswalk of IDs in section 2. In short:

| # | Misalignment | Mark |
|---|---|---|
| 1 | A CRM line holds separate IDs (cause, project, post, item, segment, bundle). A Salesforce line holds one Outcome Activity, found by looking seven **names** up in a hand-kept table | Confirmed (Apex `DonationDesignationBuilder`, `DonationLookupTables`) |
| 2 | The match is on names, not on the IDs the CRM sends. A rename in the CRM breaks it | Confirmed |
| 3 | A CRM segment is global. A Salesforce Program Cohort belongs to one Program | Confirmed from the fields |
| 4 | Program holds both the CRM project and the CRM post | Confirmed |
| 5 | Program Cohort (a group of people) is used for a price segment | Confirmed |
| 6 | A gift line has no shared key with the CRM line | Confirmed |
| 7 | The order key (`Website_Order_Id__c`) is plain text, not unique | Confirmed |
| 8 | The donor has no shared key | Confirmed |
| 9 | "Needs delivery" is set in three places that can disagree | Confirmed |
| 10 | "Has a plate" is set in two places | Confirmed |
| 11 | Plate name and tribute share one field | Confirmed |
| 12 | Order statuses differ (8 against 5) | Confirmed |
| 13 | Plan statuses differ | Confirmed |
| 14 | Payment methods: 25 against 5 | Confirmed |
| 15 | Quantity allows decimals in Salesforce | Confirmed |
| 16 | Sponsorship is flagged only in Salesforce | Confirmed |

Found since, while loading real Salesforce gifts into OUTCOMES:

| # | Misalignment | What it causes | Mark |
|---|---|---|---|
| 17 | **Two things in one field.** The Outcome Activity name holds the benefit and where it goes: "Orphan Sponsorship Aghosh Lahore". There is no separate project on the gift line | Any system reading the line must cut the name apart. OUTCOMES now does (DECISIONS 497), but only where the name begins with the benefit's name. "Sadqah General Aid" under the benefit "Sadaqah" cannot be cut | Seen in data. To read: whether the activity's Program holds the project cleanly |
| 18 | **One donor's sponsorship is several chains.** A plan's payments sit under more than one activity over time (four months "Aghosh Lahore", then "Where Most Needed") and under more than one Gift Commitment | A plan looks like two plans, or like one with payments missing. OUTCOMES joins them by benefit (DECISIONS 464) | Seen in data. To read: what moves a commitment to another activity |
| 19 | **The Direct Debit reference is only partly reliable.** "DD-225A-3": the number and letter hold, the last number does not | Plans cannot be joined on the whole reference (DECISIONS 465) | Seen in data. To read: how the reference is written |
| 20 | **Money held by a rep.** Salesforce has the status "Held by Representative" but no gift uses it: a rep's gifts arrive only after banking | The clock for delivery starts late. MWF counts a gift as received when the rep is paid (DECISIONS 463) | Confirmed in data (no gift carries the status) |
| 21 | **The rep is a text field** ("Legacy Rep"), not a link to a person | A rep cannot be trusted or cautioned as a record, only as a name | Seen in data. To read: whether a rep object exists |
| 22 | **A website order number arrives in two places.** `Website_Order_Id__c` and, for older gifts, the legacy reference | The same gift can be recognised two ways or not at all | Seen in data |
| 23 | **A gift with no designation tag.** Some lines carry a benefit whose delivery is not said | OUTCOMES asks a person once for each such benefit (DECISIONS 465) | Seen in data. To read: which setup allows a line with no designation |

## 4. The three-way map (to be completed in the deep dive)

One row for every node. A node is a field that another system needs, or a field that sets something off.

| Meaning | CRM | Salesforce | OUTCOMES | Does it set anything off? | Lines up? |
|---|---|---|---|---|---|
| Gift line | `crm_transaction_detail.id` | Gift Transaction Designation (no CRM key) | Work order, keyed on the CRM line | Creates a work order | **No** (finding 6) |
| Order | `crm_transaction.id`, `receipt_no` | Gift Transaction, `Website_Order_Id__c` | Transaction ref, order number | Recognises a copy of the same gift | Partly (finding 7) |
| Item | `crm_items.item_code` | Benefit Type, `CRM_Item_Id__c` | Item (benefit), by code | Decides the workflow | Partly: Salesforce matches by name |
| Cause | `crm_causes` | Outcome, `CRM_Cause_Id__c` | Cause, shown only | No | Partly (finding 17) |
| Project | `crm_projects` | Program, `CRM_Project_Id__c` | Project, by its Original Name or alias | Decides the partners | Partly (findings 4, 17) |
| Segment | `crm_setting_segments` | Program Cohort | Differentiator (not built yet) | Will decide partners and rate | **No** (findings 3, 5) |
| Recurring plan | `crm_subscriptions` | Gift Commitment, `CRM_Subscription_Id__c` | Plan, one row | Keeps a beneficiary's place | Partly (finding 18) |
| Needs feedback | `item_feedback` | `Is_Implementable__c`, `Implementation_Type__c` | The trigger that makes a work order | **Yes: the main trigger** | **No** (finding 9) |
| Plate or tribute | `tribute_names`, `item_platename` | `GiftPlateName__c`, `Need_Plate_Name__c` | Tribute | Needed by the partner | Partly (findings 10, 11) |
| Paid | Status 2 | Status Paid, Held by Representative | Received | Releases the work | Partly (findings 12, 20) |
| Partner | (none) | Account, record type Vendor Account | Partner | Takes the work | Not connected |
| Beneficiary | (none) | Program Enrollment, Benefit Assignment (not in use) | Beneficiary, enrolment, allocation | The outcome itself | Not connected |
| Delivery progress | (status table, built for report-back) | Case, Water4All record types | Phases, review, report | Tells the donor | Not connected |

## 5. The deep dive: what will be read in Salesforce

Read only. Nothing is saved or changed. Structure, rules and counts are recorded; no donor or beneficiary details leave Salesforce.

| Area | What to read | Why |
|---|---|---|
| Apex classes and triggers | Every class and trigger: what it does, what sets it off, what it writes | The rules that are not visible on a screen |
| Flows and Process automation | Every active flow: its trigger, its conditions, what it changes | "Some fields hold functions and flow triggers" |
| Validation rules | On every object used | What Salesforce refuses, which the CRM may still send |
| Lookup tables | WEB-MAP-Outcome Activities and WEB-MAP-Bank Account: size, shape, gaps | Findings 1 and 2 |
| Objects and fields | Each object in use: custom fields, which are filled, which are formulas | The full map of section 4 |
| Picklists | Every picklist the CRM or OUTCOMES must match | Findings 12 to 14 |
| Record types and page layouts | Which exist, which are used | How one object is made to do several jobs |
| Duplicate and matching rules | Donor matching | Finding 8 |
| Integrations | Named credentials and connected apps (names only), scheduled jobs, platform events | What already talks to what, and when |
| Permission sets | Who and what may do which | Keys for the CRM and for OUTCOMES |
| Reports and dashboards | What the team already measures | What OUTCOMES must not contradict |
| Record counts | Per object | Which parts are really used |

## 6. What comes out at the end

1. Section 3 and section 4 complete, each finding marked Confirmed with where it was read.
2. For each misalignment: which system should change, and the smallest change that fixes it.
3. What Salesforce does better and the CRM or OUTCOMES should adopt, and the other way round.
4. A short version for the Salesforce developers and one for the CRM developer, each in their own terms.
5. The knowledge base ([docs/knowledge/](knowledge/README.md)) grown with what was learned, for the help agent.

## 7. What is waiting

**Salesforce must be signed in on the browser.** On 04/12/2026 it was at its sign-in page, so no code was read that day beyond what was read on 03/12/2026.

# Salesforce misalignment brief

For Faisal, and through him the Salesforce and CRM developers. **Version 1.0, 04/12/2026.**

Read on 04/12/2026 from Salesforce Setup, signed in as a setup user, read only: the description of all 143 working Apex classes, the full documentation inside the 30 that carry the rules, all 70 flows by name and description, the validation rules of the gift, commitment, entry, case and activity objects, and the custom fields and picklists of those objects. Earlier reading (03/12/2026) is in [SYSTEMS-COMPARISON.md](SYSTEMS-COMPARISON.md). Nothing was changed in Salesforce. No donor or beneficiary detail is in this document.

## 1. The aim

Salesforce, the MWF CRM and OUTCOMES must speak to each other: sync, and feed each other data. That only works when every field or node in one connects to a field or node in the others. Where a field in one system carries a rule or sets something off, the other two have to know, or the end result is incomplete. Each system may do a task its own way. All roads have to lead to the same end result.

## 2. The verdict, on one page

**Salesforce is well built inside its own walls, and almost closed to the other two.**

| | What we found |
|---|---|
| **Good** | The code is tidy, documented and tested (about 150 test classes for 143 working ones). The CRM intake is careful: one call, one answer per donation, safe to resend, every call logged. The water funding engine is exact about money and never loses history. |
| **The core problem** | Salesforce keeps **none of the CRM's keys on the gift**. It receives the CRM's item, project, cause, segment and bundle IDs and stores them only inside a block of text on the Gift Entry. The gift line itself carries one Outcome Activity, found by matching seven **names** in a hand-kept table. It never receives the CRM's line ID or donor ID at all: they are not in the contract. |
| **What that causes** | Nothing downstream can say "this Salesforce gift line is that CRM line" with certainty. OUTCOMES, which keys its work on the CRM line, cannot be joined to Salesforce except by order number and guesswork. |
| **Second problem** | **Nothing flows back.** Salesforce has three inbound doors, all for the CRM, and no outbound call except currency rates and QR images. It tells neither the CRM nor OUTCOMES anything. A donation that changes after it was sent (a refund, a cancellation) is answered "duplicate" and not updated. |
| **Third problem** | **Two systems would deliver the same gift.** Salesforce's water funding engine creates an implementation (a Case) by itself when a donor's money reaches a price. OUTCOMES creates a work order for the same gift. They count differently: Salesforce counts **money, one donor at a time**; OUTCOMES counts **units, and donors may share**. |
| **What to do** | Agree a short list of shared keys and put them on the records, not in text. Decide which system owns delivery. Open one door from OUTCOMES into Salesforce and one from Salesforce outward. Section 8 sets this out. |

## 3. How Salesforce really works

Four engines do the work. Each is described in plain words in the knowledge base ([knowledge/salesforce-code-map.md](knowledge/salesforce-code-map.md)).

### 3.1 The donation intake (CRM to Salesforce)

1. The CRM posts 1 to 200 donations to `/v1.0/donation-ingestion`.
2. Each is checked against the contract and saved as a **Gift Entry**, with the whole donation kept as text (`CRM_Donation_JSON__c`) and its items as text (`CRM_Items_JSON__c`). The answer for each is CREATED, DUPLICATE, INVALID or FAILED.
3. After the answer is sent, a background job:
   - fills the bank account (required) and the outreach source (optional) from lookup tables;
   - turns each item's **seven names** (item, cause, post, post category, project, segment, bundle) into one Outcome Activity through the table "WEB-MAP-Outcome Activities". A blank is the words "No Data". No row, or two activities of that name, or an activity with no default designation, **fails the whole donation** until a person adds the row and presses Process;
   - records recurring plans. A donation that pays more than one plan, or a plan and one-off items, is **split into several Gift Entries**, because a Gift Transaction may belong to only one commitment;
   - hands the entries to the same processing that typed-in entries use, which resolves the donor and makes the Gift Transaction, its designations and any commitment.

### 3.2 Recurring plans

One CRM plan is one Gift Commitment, found by `CRM_Subscription_Id__c`. The CRM charges every payment and sends each as its own donation. A second door, `/v1.0/donation-plan-status`, takes the plan's status whenever it changes. Salesforce's own daily commitment flow **skips** any commitment with a CRM subscription ID: the CRM owns those.

### 3.3 Donor matching

There is no shared donor key. Salesforce scores each incoming donor against its Accounts by email, phone, address and name similarity (0 to 100), and marks the result CONFIDENT, PROBABLE, NO_MATCH or REQUIRES_REVIEW. A donor belongs to **one legal entity**: a rule refuses a gift whose legal entity differs from its donor's.

### 3.4 The water funding engine

When a gift line or a gift changes, Salesforce publishes a key (donor, activity, currency, legal entity). For each key it adds up that donor's paid lines since a cutover date, and creates one **implementation** (a Case) for every full price reached, taking the price from its own Price List in the gift's currency. It records which money funded which implementation and never moves it afterwards. The Case then walks a status path with gates (section 4, group D).

## 4. The misalignments

Each is marked with where it was read. **Who changes** is our recommendation, not a decision.

### Group A: keys. Can a record in one system be found in another?

| # | Misalignment | Read in | What it causes | Who changes, and the smallest fix |
|---|---|---|---|---|
| A1 | **The CRM line ID is not in the contract at all.** An item carries names and seven optional catalogue IDs, but not `crm_transaction_detail.id` | `DonationIngestionRequest.Item` | A Salesforce gift line cannot be tied to a CRM line. OUTCOMES keys every work order on that ID | **CRM and Salesforce.** Add `lineId` to each item; store it on the Gift Transaction Designation as an external ID |
| A2 | **The CRM donor ID is not in the contract.** The donor block has names and contact details only | `DonationIngestionRequest.Donor` | Donors are matched by look-alike details. Doubtful matches need a person. OUTCOMES holds the CRM donor ID and cannot use it in Salesforce | **CRM and Salesforce.** Add `donorId`; store it on the Account as an external ID. Matching then starts with a certain hit |
| A3 | **The catalogue IDs are sent but thrown into text.** `itemId`, `projectId`, `causeId`, `postId`, `itemSegmentId`, `itemBundleId` are "optional, kept for tracing only" | Comment in `DonationIngestionRequest`; `DonationMapper` | The gift is matched on names. A renamed item, post or segment in the CRM stops matching until a person adds a row. The ID fields that exist on Benefit Type, Program, Outcome and Program Cohort play no part | **Salesforce.** Match on the IDs first, names only as a fallback |
| A4 | **The CRM's donation ID stops at the Gift Entry.** `CRM_Donation_Id__c` is unique there, but the Gift Transaction carries only the order reference as plain text, in two fields (`Website_Order_Id__c` and `Legacy_Reference_No__c`, both filled with the same value) | `DonationMapper`; GiftEntry fields | Two gifts can carry one order reference. One CRM order can become several gift transactions (A5) | **Salesforce.** Copy the donation ID onto the Gift Transaction as an external ID |
| A5 | **One CRM order can be several Salesforce gifts.** A donation paying two plans, or a plan and a one-off, is split | `DonationPlanService` | "One order, one gift" is false. Counting gifts in Salesforce and orders in the CRM gives different numbers | **Nobody: it is forced by the platform.** But each part must carry the donation ID and its line IDs (A1, A4) so the parts can be put together again |
| A6 | **A bundle is replaced by its parent.** A designation pointing at an activity of record type Bundle is swapped for the bundle's parent activity and the quantity multiplied | `BundleOutcomeActivityHandler` | The gift no longer shows that a bundle was bought. The CRM and OUTCOMES both keep the bundle | **Salesforce.** Keep the bundle's ID on the line beside the parent |
| A7 | **The real designation is in a custom field.** The standard field is filled with a hidden placeholder, because the platform refuses the same designation twice on one gift | `GiftTransactionDesignationTriggerHandler` | Any report or integration reading the standard field gets placeholders | **Anyone reading Salesforce** must read `Gift_Designation__c`. Worth a line in every integration brief |

### Group B: the catalogue. Do the three mean the same thing by item, cause, project?

| # | Misalignment | Read in | What it causes | Who changes |
|---|---|---|---|---|
| B1 | **Seven names against one activity**, in a hand-kept table. Every combination sold needs a row first | `DonationDesignationBuilder`, `DonationLookupTables` | A new appeal page selling an existing item fails every donation until a row is added | **Salesforce.** As A3 |
| B2 | **Cause and project in one name.** The activity's name is the benefit followed by where it goes ("Orphan Sponsorship Aghosh Lahore"). The gift line holds nothing else | Seen in data; the line's fields confirm it holds only the activity | Any reader must cut the name apart. OUTCOMES does (DECISIONS 497), but cannot where the name does not begin with the benefit | **Salesforce.** Put the Program on the gift line, or expose the activity's own Outcome and Program in every export |
| B3 | **Program holds both a project and an appeal page** | ID fields on Program | A line with both has two candidate programs | **Salesforce.** Two record types, or two objects |
| B4 | **A segment is stored as a Program Cohort**, a group of people that belongs to one program | ID fields on Program Cohort | A segment used under two projects cannot be stored twice. Staff read "cohort" as beneficiaries. A separate custom object `Cohort__c` also exists | **Salesforce.** A segment needs its own home |
| B5 | **None of the programme objects is used by any code.** Program, Program Cohort, Program Enrollment, Benefit Assignment, Benefit Disbursement and Outcome are never queried by any of the 143 classes | Analysis of every query in the code | They are a catalogue for people to look at, not a working model. The claim that Salesforce "already follows the OUTCOMES framework" is true of the names only | **A decision for MWF:** either Salesforce's programme objects become real (large), or OUTCOMES is the delivery system and Salesforce shows its results |
| B6 | **"Needs delivery" is set in four places.** `Is_Implementable__c` and `Default_Case__c` on the activity; `Implementation_Type__c` on the benefit type; a settings row for the type; and `item_feedback` in the CRM, which is **not in the contract** | Fields; `ImplementationFundingConfig` | Four switches that can disagree. The CRM's own switch, which is what makes a work order in OUTCOMES, never reaches Salesforce | **CRM and Salesforce.** Send `itemFeedback` on the item; treat the CRM as the source |
| B7 | **The rule that an implementable activity must have a default case is switched off** | Validation rule `Require_Default_Case_When_Implementable`, not active | An implementable activity can exist with no case type | **Salesforce.** Switch it on once the data is clean |
| B8 | **Only water is implementable.** `Implementation_Type__c` has one value: Water4All Implementation. `Default_Case__c` already lists Animal Sacrifice Case and Sponsorship Case | Picklists | Sponsorship and sacrifice are named but not built | See group D |
| B9 | **Intention: 7 values in Salesforce, 3 allowed from the CRM** (Sadqah, Zakat, General). Qurbani, Aqeeqah, Gift and Other exist only for staff | `DonationMapper`; picklist | A CRM gift with any other intention is refused as INVALID | **CRM and Salesforce.** Agree the full list both ways |
| B10 | **Sponsorship is flagged only in Salesforce** (`Is_Sponsorship_Item__c`) | Fields | The CRM cannot say which items are sponsorships; OUTCOMES decides it by workflow | **Agree one source.** OUTCOMES' workflow is the natural owner |

### Group C: status and life of a gift. Do they agree what happened?

| # | Misalignment | Read in | What it causes | Who changes |
|---|---|---|---|---|
| C1 | **A donation cannot be updated after it is sent.** A second send with the same donation ID is DUPLICATE and nothing is saved | `DonationIngestionService` | A gift paid, sent, then refunded or cancelled in the CRM stays Paid in Salesforce unless staff use the Gift Refund flow by hand. OUTCOMES does catch this from the CRM (DECISIONS 477), so OUTCOMES and Salesforce can disagree on whether a gift is paid | **Salesforce.** A status door for donations, like the one plans already have |
| C2 | **Pending orders are never sent.** Only Paid, Failed, Refunded, Cancelled | `DonationMapper` | Salesforce has Unpaid and Pending statuses that the CRM never uses | Fine as it is. Record it |
| C3 | **Part refunded, Written-Off and Held by Representative cannot come from the CRM** | `DonationMapper`; status picklist | A rep's cash reaches Salesforce only after banking. MWF counts it as received when the rep is paid (DECISIONS 463) | **CRM.** Send a rep-held status and the rep. Salesforce already requires an Affiliation for that status |
| C4 | **Cancelled and completed plans both become Closed** | `DonationPlanStatusService` | Salesforce cannot tell a plan that ran its course from one a donor stopped, except by reading the reason text | **Salesforce.** Keep the CRM's word in its own field |
| C5 | **A plan's status can be refused today and accepted tomorrow.** While a payment is due today or later, a change is FAILED with the date it will work from | `DonationPlanStatusService` | The CRM must resend. A plan can be paused in the CRM and Active in Salesforce for days | **CRM.** Resend on the date given. Worth a check |
| C6 | **A plan with no processed first payment does not exist yet** (NOT_FOUND) | `DonationPlanStatusService` | A status sent before the first payment is lost unless resent | **CRM.** Resend after the first payment |
| C7 | **Salesforce stopped running its own rules for CRM plans.** The daily commitment flow skips any commitment with a CRM subscription ID | Flow "Process Gift Commitments (except CRM plans)" | Lapsed and Failing are worked out by Salesforce only for plans the CRM does not own. For CRM plans, "Lapsed" never happens | Record it. OUTCOMES works out missed months itself |
| C8 | **The donor is thanked by the CRM, and Salesforce is told not to.** Every paid or refunded CRM donation is marked acknowledged, Sent by Email | `DonationMapper` | If OUTCOMES later sends a report or a thank-you, three systems hold an "acknowledged" idea that do not know of each other | **Agree who sends what.** One message plan across the three |
| C9 | **A donor belongs to one legal entity.** A gift's legal entity must match its donor's | Validation rule `Record_LE_Must_Match_With_Donor_LE` | One person giving in the UK and the USA is two donors in Salesforce. In OUTCOMES one organisation holds every site | Record it. It shapes how sister organisations are modelled |

### Group D: delivery. Who makes the pump?

| # | Misalignment | Read in | What it causes | Who changes |
|---|---|---|---|---|
| D1 | **Both systems create the delivery.** Salesforce makes an implementation Case when money reaches a price. OUTCOMES makes a work order when a gift that needs feedback arrives | `ImplementationCaseService`; OUTCOMES | Two records of one pump, with two codes, in two places, each with its own progress | **A decision for MWF.** Our recommendation: OUTCOMES owns delivery; Salesforce shows the result |
| D2 | **Money against units.** Salesforce: pool of money divided by the price list price in the gift's currency. The line's own unit price is deliberately ignored ("a £15 monthly line carries £15, so counting by it made every instalment a whole pump"). OUTCOMES: units per outcome, set on the workflow or the item | `ImplementationFundingCalculator` | The two can disagree on how many pumps a donor has funded, especially with discounts, part refunds and price changes | **Agree one sum.** Salesforce's is the more careful with money; OUTCOMES' fits sponsorships. See section 6 |
| D3 | **One donor at a time against shared.** The funding key holds the donor: two donors' money is never pooled. OUTCOMES lets several gifts share one outcome (DECISIONS 341) | `ImplementationFundingConfig` | A £90 gift from each of two donors is no pump in Salesforce and one shared pump in OUTCOMES | **A decision for MWF.** If sharing is wanted, Salesforce cannot do it today |
| D4 | **Three price lists.** The CRM's price lines, Salesforce's `Price_List__c` (the oldest row wins when there are several), and OUTCOMES' partner agreement rates | `ImplementationFundingCalculator`; CRM; OUTCOMES | A pump can cost three different amounts | **CRM is the source of what the donor pays.** Salesforce should take its price list from the CRM catalogue call |
| D5 | **Two status paths, one field.** Case status holds two generations: Registered, Plate Confirmed, Allocated, Ordered, Evidence In, Evidence Verified, Report Ready, Donor Informed; and Draft, Order Sent, In Progress, Evidence Complete, Verified, Reported, Final Payment, Closed. OUTCOMES has its own phases per workflow | Case status picklist; validation rules | Three vocabularies for progress | **Map them** (section 5). OUTCOMES can already take step names from Salesforce (roadmap SL1) |
| D6 | **The gates.** A status may only move to the next stage; a closed case cannot be reopened; a new implementation must start at Registered and a batch at Draft; stages from Plate Confirmed on need a confirmed plate name. A permission lets a person bypass them | Four validation rules on Case | OUTCOMES allows undo and has no gate of this kind | **OUTCOMES could adopt** the gate idea (roadmap SL2), with undo kept for mistakes |
| D7 | **Plate name: 40 characters with a status.** Pending, Needs Shortening, Confirmed, Changed, No Reply. A longer name is never cut: the officer agrees a shorter one. A flow gives the officer a task due in 7 days, reminds on days 2 and 5, and on day 7 marks No Reply and moves on | `ImplementationCaseService`; flows "Implementation Plate Confirmation" and "Implementation Confirm Plate Name" | The CRM sends up to 255 characters in one field that is also the tribute. OUTCOMES keeps up to 500 with no status | **OUTCOMES should adopt** the plate status and the 7-day confirmation. **CRM** should send plate name and tribute apart |
| D8 | **A refund never removes an implementation.** It leaves it short, to be flagged | `ImplementationCaseService` | OUTCOMES puts a refunded gift in front of a person (DECISIONS 477) and keeps the work order | Aligned in spirit. Record it |
| D9 | **A vendor is on the case; nothing assigns it.** `Vendor_Account__c` is a lookup a person fills. No capacity, order or agreement rule | Case fields | OUTCOMES assigns by project order, capacity and due diligence | **OUTCOMES owns assignment.** If Salesforce keeps cases, the vendor comes from OUTCOMES |
| D10 | **Evidence and media are a folder link** (`Media_Folder_URL__c`) | Case fields | OUTCOMES holds evidence per phase | To agree when reports are built |

### Group E: money and dates. Things Salesforce does that the others do not

| # | What Salesforce does | Read in | For the others |
|---|---|---|---|
| E1 | **Stamps an exchange rate on every money record** from a daily table of every currency pair, by the record's date, into the home currency of its legal entity. A rate a person typed is never overwritten. A missing rate is flagged, not zero | `ExchangeRateService`, `ExchangeRateImportService` | The CRM has a converter. OUTCOMES has none yet (roadmap FX1). **Adopt Salesforce's rule in OUTCOMES**: the rate is fixed by the date, and a rate set by hand sticks |
| E2 | **Stamps a Hijri date on every gift**, from a calendar kept per legal entity and corrected after a moon sighting | `HijriDateService` and others | Neither other system does. Worth adopting only if reports need it |
| E3 | **Gift Aid declarations** roll up to the donor with a valid-from and valid-to window | `GiftAidDeclarationService` | Stays in Salesforce. OUTCOMES does not manage money |
| E4 | **Bank deposits.** Gifts roll up to a Batch Deposit, which must share their currency | `BatchDepositRollupHandler` | Stays in Salesforce |
| E5 | **Budgets, expenses and head accounts** exist as objects | Custom objects | OUTCOMES records partner costs for reference. **A future link**: partner costs to Expenses |
| E6 | **Year-restarting codes** such as WFA-S-26 followed by a number, issued under a lock | `CodeSequenceService` | OUTCOMES numbers outcomes OUT-0001. **Agree one code** if both keep a record of a pump |

### Group F: what is inconsistent inside Salesforce itself

| # | Finding | Read in |
|---|---|---|
| F1 | Case has two picklists with the label Legal Entity Identifier (`Legal_Entity_Identifier__c` and `LegalEntityIdentifier__c`) | Case fields |
| F2 | The order reference is stored twice on the entry, and the legacy field holds 20 characters where the website field holds 255 | GiftEntry fields; `DonationMapper` |
| F3 | Donation Type has five labels on screen and three other words in code (Donation, Recurring Donation, Payment) | Picklist; validation rules |
| F4 | A second set of ID fields beginning `fep_` exists beside every CRM ID field, and the entry has `fep_Item_json__c`. So a **second intake** was designed for, alongside the CRM | Fields. We still do not know what "fep" is |
| F5 | 17 separate flows copy the legal entity onto a record, one per object | Flow list |
| F6 | The rep is free text (`Legacy_Rep__c`, 50 characters), while the status Held by Representative needs an Affiliation, which is an Account | Fields; validation rule |
| F7 | Three ways to group gifts by where they came from: Channel (20 values), Forum (8 values) and Google Sheet Detail | Picklists; objects |

## 5. The three-way map

A node is a field another system needs, or a field that sets something off.

| Meaning | CRM | Salesforce | OUTCOMES | Sets something off? | Lines up? |
|---|---|---|---|---|---|
| Donation | `crm_transaction.id` | Gift Entry `CRM_Donation_Id__c` (unique). Not on the Gift Transaction | Transaction ref | Duplicate check | **Partly** (A4) |
| Order number | `receipt_no` | `Website_Order_Id__c`, `Legacy_Reference_No__c` (text, not unique) | Order number | How a Salesforce gift is recognised as a copy of a CRM gift | **Partly** |
| Gift line | `crm_transaction_detail.id` | Gift Transaction Designation, no CRM key | Work order key | Creates the work order | **No** (A1) |
| Donor | `donor_id` | Account, no CRM key. `Legacy_Donor__c` holds QuickBooks IDs | CRM donor ID and display name | Reports, portal | **No** (A2) |
| Item | `item_code`, `item_id` | Benefit Type `CRM_Item_Id__c` (unused in matching) | Item by code | Decides the workflow | **Partly** (A3) |
| Cause | `cause_id` | Outcome `CRM_Cause_Id__c` | Cause, shown only | No | **Partly** (B2) |
| Project | `project_id` | Program `CRM_Project_Id__c` | Project by name or alias | Decides the partners | **Partly** (B2, B3) |
| Appeal page | post | Program `CRM_Post_Id__c` | Not held | No | Not connected |
| Segment | `segment_id` | Program Cohort `CRM_Segment_Id__c` | Differentiator (planned) | Will decide partners and rate | **No** (B4) |
| Bundle | `bundle_id`, quantity | Outcome Activity, record type Bundle; replaced by its parent on the line | Bundle quantity | Units | **Partly** (A6) |
| Recurring plan | `crm_subscriptions.id` | Gift Commitment `CRM_Subscription_Id__c` | Plan | Keeps a beneficiary's place | **Yes** |
| Plan status | pending, active, past_due, paused, cancelled, completed | Draft, Active, Failing, Paused, Closed, Closed (plus Lapsed, own plans only) | The CRM's word | Holds or releases a place | **Partly** (C4) |
| Paid | Paid, Failed, Refunded, Cancelled | Paid, Failed, Fully Refunded, Canceled (plus four the CRM cannot send) | Received, including held by a rep | Releases the work | **Partly** (C1, C3) |
| Needs feedback | `item_feedback` (not sent to Salesforce) | `Is_Implementable__c`, `Default_Case__c`, `Implementation_Type__c` | The trigger that makes a work order | **Yes, the main one** | **No** (B6) |
| Plate name | `tribute_names`, `item_platename` | `GiftPlateName__c` (255) on the line; `Confirmed_Plate_Name__c` (40) and `Plate_Status__c` on the case | Tribute (500), no status | Gates the case | **Partly** (D7) |
| Intention | The CRM's list | 7 values, 3 accepted from the CRM | Shown only | Refuses a donation | **Partly** (B9) |
| Site and legal entity | Website | Legal Entity `CRM_Entity_Id__c`; one donor, one entity | Site mark on a gift | Home currency, Hijri calendar | **Partly** (C9) |
| Price | Price list line | `Price_List__c` per currency | Partner agreement rate | Number of pumps in Salesforce | **No** (D4) |
| Partner | (none) | Account, record type Vendor Account; `Vendor_Account__c` on the case | Partner, with order, capacity, due diligence | Takes the work | Not connected |
| Implementation | (none) | Case, record type Water4All Implementation, `Implementation_Code__c` | Work order, then outcome OUT-0001 | The delivery itself | **Conflict** (D1) |
| Batch | (none) | Case, record type Water4All Batch | Batch per partner | Hand-over to the partner | Not connected |
| Progress | Status table for report-back | Case status, two paths | Phases per workflow | Tells the donor | **No** (D5) |
| Beneficiary | (none) | Program Enrollment, Benefit Assignment: not used by any code | Beneficiary, enrolment, allocation | The outcome for a sponsorship | Not connected |
| Exchange rate | Converter | Stamped on every money record | None yet | Reports in one currency | Not connected (E1) |

## 6. What each does better, and who should adopt it

| From | What | Adopt in |
|---|---|---|
| **Salesforce** | One answer per record, with a code the sender can act on (REQUIRED, UNKNOWN_VALUE, TOO_LONG, AMOUNT_MISMATCH, REJECTED), and the rule that INVALID must not be resent unchanged while FAILED may | CRM API and OUTCOMES API |
| **Salesforce** | Every call logged with the caller's own correlation ID, echoed back | OUTCOMES |
| **Salesforce** | A switch for each automatic behaviour, so an administrator can turn one off without a release | OUTCOMES (it has feature switches per organisation; extend to rules) |
| **Salesforce** | Plate name confirmation: a status, a 40-character limit, a task with reminders, and a "No Reply" outcome so nothing waits for ever | OUTCOMES |
| **Salesforce** | Money allocation that is first in first out, never moved by later money, never deleted, with units fixed at the price of the day | OUTCOMES, for shared outcomes |
| **Salesforce** | Exchange rate fixed by date; a rate typed by a person is never overwritten; a missing rate is flagged | OUTCOMES (FX1) and the CRM |
| **Salesforce** | Status gates on a case, with a named permission to bypass | OUTCOMES (SL2) |
| **CRM** | Separate IDs for item, cause, project, post, segment and bundle on every line | Salesforce |
| **CRM** | One catalogue of items and prices | Salesforce and OUTCOMES, through the catalogue call |
| **OUTCOMES** | Keys every record on the source's own ID, and keeps the source's own plan ID through a join | Salesforce |
| **OUTCOMES** | One donation changing later is put in front of a person (refund, cancel, a corrected name) | Salesforce |
| **OUTCOMES** | Partners with capacity, order, due diligence and agreed rates; assignment by rule | Salesforce, if it keeps cases |
| **OUTCOMES** | Beneficiaries, enrolment and allocation that are really used | Salesforce shows the result; it does not need to rebuild them |
| **OUTCOMES** | Several donors sharing one outcome | A decision for MWF (D3) |

## 7. Questions for the Salesforce developers

1. What is "fep"? A second intake has ID fields and its own item text field.
2. Why are the catalogue IDs not used for matching? Was it a decision, or a first version?
3. Is a status door for donations planned, so a refund after sending can arrive?
4. Is the plan for sponsorship and animal sacrifice to copy the water engine (money, one donor), or something else? `Default_Case__c` already names both.
5. Does anything read Program, Program Cohort, Program Enrollment or Benefit Assignment through flows or reports? No code does.
6. Is the funding engine live? Its switches ship off, with a note to turn the subscriber on first.
7. Would you accept `lineId` and `donorId` in the contract and store them as external IDs?

## 8. What we recommend

In order. Each is small on its own.

1. **Four shared keys, on the records.** Donation ID on the Gift Transaction. Line ID on the Gift Transaction Designation. Donor ID on the Account. Catalogue IDs used for matching. This single step makes every other join certain. (A1 to A4)
2. **Send what makes delivery happen.** `itemFeedback`, and plate name apart from tribute, in the CRM's contract with Salesforce. (B6, D7)
3. **Decide who owns delivery.** Our recommendation: OUTCOMES. Salesforce keeps its water cases until OUTCOMES is live for water, then shows OUTCOMES' result on the gift. (D1 to D3)
4. **Open two doors.** OUTCOMES to Salesforce: delivery status and report link per line ID, the same message it already sends the CRM. Salesforce: a status door for donations. (C1)
5. **One catalogue.** The CRM's catalogue call feeds both Salesforce's price list and OUTCOMES. (D4)
6. **One vocabulary.** The map of section 5 becomes a page each system's team can read, kept in the knowledge base.

## 9. Not read yet

| Area | Why it matters |
|---|---|
| The rows of the lookup tables (how many, which combinations are missing) | Size of the daily hand work |
| Record counts per object, and how many gifts carry each key | Which findings bite hardest |
| The inside of the flows (only names and descriptions were read) | Rules that live in a flow and not in code |
| Permission sets and who the integration user is | Keys for OUTCOMES |
| Reports and dashboards | What the team already measures |
| The settings rows: implementation types, trigger switches, clustering | Which features are actually on |
| The donor-matching thresholds in full | How many donors need review |

These are the next nights' reading. Salesforce must be signed in on the browser for each.

**Tried on 05/12/26, with Setup open:**

| Area | Result |
|---|---|
| Record counts per object (Storage Usage) | Closed to the sign-in used. An administrator's export or a report is needed |
| Settings rows: Implementation Type, Implementation Comms, Trigger Setting | Closed to the sign-in used |
| Settings rows: clustering | Read. One row per country giving a region; postcode, city, zone and cluster are "Anonymous" in the first 200 rows. More rows not read |
| Permission sets | List opens; custom sets not yet told apart from Salesforce's own |

So three of the seven areas need wider read access for that sign-in, or a Salesforce administrator to export them. Nothing was changed in Salesforce.

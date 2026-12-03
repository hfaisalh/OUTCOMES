# Salesforce integration brief (for the MWF Salesforce developers)

Version of 03/12/2026. It sits beside [SALESFORCE-EXPORT-BRIEF.md](SALESFORCE-EXPORT-BRIEF.md), which covers the report files we use until this API exists.

**How this was written.** We read object and field definitions in Setup on 01/12/2026 and 03/12/2026 (no records opened, nothing changed), the column headings of four saved reports, and the CRM's side of "CRM to Salesforce Integration, API Contract v1". Where we are still guessing it says **confirm**. Please correct any name: you know the org and we do not. How your objects line up with the CRM's, and where they do not, is in [SYSTEMS-COMPARISON.md](SYSTEMS-COMPARISON.md): please read its seven questions with this brief.

## 1. What OUTCOMES is, and why it needs Salesforce

OUTCOMES is MWF's fulfilment and donor-feedback system. It takes a paid gift line for something that owes the donor a delivery or a report (a sponsorship, a water pump, a house), routes it to an implementing partner, tracks the work, and produces the report. It does not manage money. Salesforce stays the record of gifts and donors.

It needs Salesforce for one reason: **many gifts exist only there.** Direct Debit, standing order, bank, cash, cheque and centre gifts never pass through the website CRM. Today a person exports two reports and uploads them. That works, but:

| Problem with files | Seen in the rehearsal (2026 data) |
|---|---|
| Recurring plans are guessed from payment patterns, because the report has no commitment key | About 270 plans split wrongly when an outcome activity's name changed month to month |
| A stopped plan is guessed from the last payment date | 256 one-payment plans, 18 that may only be late |
| The same donor in the CRM and Salesforce is matched by name | 63 doubtful pairs |
| The same website gift in both systems has no shared key on some records | 98 look-alike gifts held back |
| A file is a snapshot | A sponsorship looks late until someone uploads again |

## 2. Three decisions we need from you first

| # | Question | Why it matters |
|---|---|---|
| 1 | **Alongside or inside?** Will OUTCOMES run beside Salesforce through an API (this brief), or do you intend to rebuild fulfilment inside Salesforce (Apex and Lightning)? | It decides everything else. OUTCOMES keeps its business rules as pure functions with tests so they can be ported either way |
| 2 | **Who creates a delivery?** Your funding engine (SF-2152, `Implementation_Funding__c`, `Implementation_Allocation__c`, Cases of record type "Water4All Implementation") creates one delivery for every full price a donor has saved. OUTCOMES creates work orders from the same payments | Two engines would make two pumps from one gift. One system must own it for each kind of item |
| 3 | **Is the engine on, and is 01/01/2028 the real cut-over date** in the Implementation Type metadata record for Water4All? | It tells us which system owns saving up until then |

Our suggestion for 2: for any item whose benefit type has an implementation type and whose engine is switched on, Salesforce creates the delivery and OUTCOMES **reads the Case** as its work order. For everything else OUTCOMES creates the work order from the gift line. Section 6 allows for both.

## 3. Access

| Topic | Request |
|---|---|
| App | A Connected App (or External Client App) named OUTCOMES, in the sandbox first |
| Flow | OAuth 2.0 **JWT bearer** with a certificate, the flow the CRM already uses towards you, or client credentials. No user password, no refresh token kept on our side |
| User | A dedicated integration user with the Salesforce Integration licence and one permission set, `OUTCOMES_Integration` |
| Read | Object and field permission on **only** the objects and fields in section 5. No View All Data |
| Write | Only through the Apex REST resource of section 6, or create and edit on one custom object you make for it |
| Hidden by field-level security | Every field in section 4 |
| IP | We host on Vercel, which has no fixed outgoing address. Please do not restrict the app by IP range; rely on the certificate |
| Limits | A read every 15 minutes at most, the Bulk API 2.0 for the first full load. Tell us your daily API allowance so we stay well inside it |
| Secrets | The consumer key and certificate through a password manager, never by email or chat |

## 4. Never expose to the integration user

- `PersonEmail`, phone and mobile fields, mailing and billing addresses, `PersonBirthdate`
- Bank account numbers, sort codes, Direct Debit mandate details (the **Direct Debit number** as a reference is wanted, the bank details behind it are not)
- Gift Aid declarations
- Notes, files and Chatter on a donor
- Any child or beneficiary record

OUTCOMES holds a donor as an ID and a display name only.

## 5. What OUTCOMES needs to read

Two ways to give it, your choice:

- **Option A, standard API.** We query with SOQL through the REST API and the Bulk API, filtered by `SystemModstamp`. Nothing for you to build beyond the permission set. You tell us the API names.
- **Option B, Apex REST.** You build read resources beside the two you already have (`/services/apexrest/v1.0/donation-ingestion`, `/donation-plan-status`), for example `/services/apexrest/v1.0/outcomes/gift-lines?since=&cursor=`. More work for you, but the shape is yours to control and a field rename never breaks us.

Either way we need, for every row: the record `Id`, `SystemModstamp`, and `IsDeleted` (we read deleted rows too, with `queryAll`, so a gift that went away is noticed).

### 5.1 Gift lines (the main read)

One row per designation on a gift: `GiftTransactionDesignation`, the detail of `GiftTransaction`.

| We need | Where we think it is | Used for |
|---|---|---|
| Line ID | The designation row's `Id` | The work order's key. It must be stable |
| Gift ID and name | Gift Transaction `Id`, `Name` | Grouping lines of one gift |
| Status | Gift Transaction status (Paid, Failed, Refunded, Cancelled and others: tell us the exact values) | Only paid lines are fulfilled. A later refund must reach us as a change |
| Gift date, completion date | `Donation_Date__c`, the report's Completion Date | |
| Amount, unit price, quantity, currency | The designation amount, `Unit_Price__c`, `Quantity__c`, `CurrencyIsoCode` | Reference only. 15 rows had a quantity such as 30.00 or 0.40: is quantity ever used for something else? |
| Donor | `DonorId` (Account `Id`) | |
| Gift designation | `Id` and name | |
| Outcome activity | `Id` and name | Its name changes month to month for some, so we must key on the **Id** and on the benefit |
| Benefit | The outcome activity's benefit: `Id` and name | What is delivered. This is what OUTCOMES maps to a catalogue item |
| Implementable | `Is_Implementable__c` on the Outcome Activity, with `Is_Sponsorship_Item__c` and `Need_Plate_Name__c` beside it, and `Implementation_Type__c` on the Benefit Type | The filter. 26,787 lines in 2026 were not implementable and are ignored |
| Intention | `Intention__c` | Zakat, Sadqah, General |
| Plate name | `GiftPlateName__c` | What a plaque says |
| Recurrence type | `Recurrence_Type__c` | One-off or recurring |
| Commitment | The Gift Commitment `Id` on the gift | Joins a payment to its plan exactly |
| Payment method, channel | `PaymentMethod`, `Channel__c` | Labels |
| Receiving account | `Bank_Account__r.Name` | Name of MWF's own account only |
| Centre and rep | `Affiliation__c`, `Legacy_Rep__c` | Who the report is credited to. Names or IDs only |
| Campaign | `Campaign.Name` | Label |
| Legacy reference | `Legacy_Reference_No__c` | Matches the spreadsheet framework |
| **Website keys** | `Website_Order_Id__c` on the gift. The line itself holds no CRM ID: the catalogue IDs sit on the records its Outcome Activity points to | See 5.5 |
| Case, fund | `Case__c`, `Implementation_Fund__c` | The delivery and the saving pot a line belongs to, where your engine made them |

From 1 January 2025 for the first load, then changes only.

### 5.2 Gift commitments

Every recurring gift and pledge. This read removes most of the guessing.

| We need | Where we think it is |
|---|---|
| Commitment `Id`, `Name`, donor Account `Id` | Gift Commitment |
| Type and schedule type | The report's Type and Schedule Type (`Commitment_Type__c`, `Schedule_Type__c`) |
| **Status**, with the exact values | Active, paused, lapsed, cancelled, completed, as you name them |
| Amount, currency, frequency | `Recurring_Amount__c`, `TransactionPeriod` |
| Start, end, next due, last paid | `EffectiveStartDate` and the schedule's dates |
| Instalments planned and paid | Empty when open ended |
| **Direct Debit number** | `Direct_Debit_No__c` |
| **CRM subscription ID** | `CRM_Subscription_Id__c` |
| Spreadsheet link | `Google_Sheet_Detail__c` |
| Gift designation, outcome activity, benefit | IDs and names |

Questions: how do Direct Debit collections arrive in Salesforce and how often? How is a failed collection shown: a failed gift transaction, a status on the commitment, or nothing? When a donor changes their Direct Debit, is it the same commitment or a new one, and is the old one linked?

### 5.3 Reference lists

| List | Fields |
|---|---|
| Gift designations | `Id`, name, active |
| Outcome activities | `Id`, name, gift designation, benefit, active. If an activity is created each month for the same thing, tell us the field that says they are the same thing |
| Benefits and benefit types | `Id`, name, type, implementation type, the implementable flag |
| Price list | `Price_List__c`: item or benefit, currency, price, valid from and to. Reference only, and needed if the engine's "one delivery per full price" is to be mirrored |
| Programs | `Id`, name: only if you want sponsorship enrolments written back (section 7) |

### 5.4 Donors

One row per Account that appears in 5.1 or 5.2.

| We need | Where |
|---|---|
| Account `Id` | |
| Display name | `Name`. Nothing else about the person |
| Record type | Individual, organisation, community centre (`Type__c`, record type) |
| Legacy donor ID | `Legacy_Donor_ID__c`, the six digit number of the sponsorship spreadsheets |
| Head account | The report's Head Account Name, as an `Id`: who a household's or centre's gifts roll up to |
| **CRM donor ID** | Not held today. See 5.5 |

### 5.5 Contract v1: three small additions

A website gift reaches you through Donation Ingestion and reaches OUTCOMES from the CRM. We must recognise it as one gift. Today we match on the order number and a date within seven days, then on item, price and date. Keys would make it exact.

**What OUTCOMES does with a website gift.** The CRM is the source for it. When Salesforce holds the same gift, OUTCOMES ignores the Salesforce copy. So the only thing we need from you for a website gift is a sure way to know it is one: the CRM's gift ID and line ID on the record.

Already in the contract, and we would like to **read them back** from you:

| Contract v1 field | Please confirm where you store it |
|---|---|
| `donationId` | Is this `Website_Order_Id__c`, or is that `orderReference`? The field is plain text and not unique: please make it an external ID |
| `orderReference` | |
| `items[].itemId`, `itemSegmentId`, `itemBundleId`, `projectId`, `causeId`, `postId` | Not on the designation row. We found them on the catalogue records instead: `CRM_Item_Id__c` (Benefit Type), `CRM_Segment_Id__c` (Program Cohort), `CRM_Bundle_Id__c` (Outcome Activity), `CRM_Project_Id__c` and `CRM_Post_Id__c` (Program), `CRM_Cause_Id__c` (Outcome). **Please keep the IDs as sent on the designation row too**, so the line can be read without resolving an activity |
| `items[].subscription.subscriptionId`, `installmentNo` | `CRM_Subscription_Id__c` on the commitment, and the instalment number on the gift |

Asked of the CRM developer, and needing your agreement to accept and store:

| New field | On | Why |
|---|---|---|
| `items[].lineId` | The designation row, as an external ID | The CRM's line ID is the key of an OUTCOMES work order. With it a Salesforce line and an OUTCOMES work order are joined exactly, and a gift with two lines of one item stops being ambiguous |
| `donor.crmDonorId` | The Account, as an external ID (one per site, since a CRM donor belongs to one website) | "Is this the same donor?" is guessed from names today |
| `items[].priceLineId` | The designation row | Optional. The price list line the donor chose |

Also: from which date has contract v1 been live, and how were website gifts sent before it? Many 2026 website gifts in Salesforce carry no website order ID.

## 6. What OUTCOMES writes back

Salesforce should be able to show, on a gift, whether it has been delivered and reported. We would rather you own the shape. A suggestion:

`POST /services/apexrest/v1.0/outcomes/delivery-status`, in the style of your Donation Plan Status call: up to 25 items, an `X-Correlation-Id` header, a result for each item, safe to repeat.

```json
{ "deliveries": [ {
  "workOrderKey": "SF-a1B000000000001",
  "giftLineId": "a1B000000000001",
  "status": "delivered",
  "stage": "Report sent",
  "partnerRef": "P-014",
  "batchRef": "P-014-B007",
  "outcomeRef": "PMP-0007",
  "deliveredOn": "2026-11-20",
  "reportedOn": "2026-12-01",
  "reportUrl": "",
  "updatedAt": "2026-12-01T10:00:00Z"
} ] }
```

```json
{ "results": [ { "workOrderKey": "SF-a1B000000000001", "status": "UPDATED" } ] }
```

| Field | Meaning |
|---|---|
| `workOrderKey` | OUTCOMES' key. Please store it as an **external ID** and upsert on it |
| `giftLineId` | The designation row it belongs to. For a website gift we can also send `lineId` (the CRM line) once 5.5 is in |
| `status` | `assigned`, `in_progress`, `delivered`, `reported`, `cancelled` |
| `outcomeRef` | The reference of what was delivered, such as a pump's code. Never a place or a person |
| `reportUrl` | Empty for now |
| Result | `UPDATED`, `NOT_FOUND` or `INVALID` with a reason, as your plan status call answers |

Where it lands is your choice: fields on the designation row, a child object, or the Water4All Case where one exists (its implementation code and legacy code look like our `outcomeRef`). Tell us which.

**Never written:** money, donor contact details, and anything about a child. A sponsored child's name, photo and details stay in OUTCOMES under its own access rules. If you need the sponsorship's reference (such as `A-0365`) on the gift, say so and MWF will decide.

## 7. Later, once the three decisions are made

| Topic | Thought |
|---|---|
| Deliveries made by your engine | OUTCOMES reads Cases of record types "Water4All Implementation" and "Water4All Batch" (implementation code, status, vendor, batch, plate status) as work orders and batches, and writes progress to them |
| Saving up | If Salesforce owns it, OUTCOMES needs the funding pot per donor and item (`Implementation_Funding__c`: status Open, Stalled, Closed, Reallocated; balance) to show a donor "three payments of ten" |
| Plate names | Your flow confirms a name of up to 40 characters with the donor and marks longer ones Needs Shortening. OUTCOMES would read the plate status and not ask twice |
| Sponsorships | Your programme model (Program, Program Enrollment, Benefit, Benefit Assignment) could receive one enrolment per sponsored place, with dates and status and no child details |
| Push in place of polling | Change Data Capture or a platform event on the gift line and the commitment, so a failed Direct Debit reaches OUTCOMES in minutes |
| B2B funding | OUTCOMES now handles funders that agree a proposal and pay in stages. If those payments are booked in Salesforce, we would read them like any gift, with the proposal reference on the gift |

## 8. What to send us

1. Answers to the three decisions in section 2.
2. For every row of section 5: the object and field API name, or "not held" and where the information is.
3. The exact picklist values of gift status, commitment status and schedule type.
4. Whether you prefer option A or option B.
5. A sandbox with invented or masked data, and the app's consumer key and certificate through a password manager.
6. Row counts for 2025 and 2026 of gift lines and commitments, so we can check a full load.

## 9. How we will check it

- The integration user cannot read an email, a phone, an address or a bank field, through the API or a report.
- A full load of 2026 gives the row counts you stated.
- Refund a gift in the sandbox: its lines come in the next read with the new status.
- Delete a gift: its lines come marked deleted.
- Cancel a commitment: it comes with the new status, and the gifts already paid keep their commitment `Id`.
- A website gift sent through Donation Ingestion carries the same order ID and line ID that the CRM gave OUTCOMES.
- Post the same delivery status twice: one record, updated.
- Post a delivery status for an unknown line: `NOT_FOUND`, and the others in the call are still saved.

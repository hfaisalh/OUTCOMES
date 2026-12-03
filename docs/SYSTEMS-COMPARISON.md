# The CRM, Salesforce and OUTCOMES compared

Written 03/12/2026 for Faisal, the CRM developer and the Salesforce developers.

**How it was made.** The CRM side is from its code (`mwf_crm`). The Salesforce side is from Setup, read on 03/12/2026 with the setup account: object fields, field types, picklist values, record types and validation rule names. **No donor, gift or child record was opened and nothing was changed.** What we did not see is listed at the end.

## 1. The short answer

The two systems describe a gift with **two different trees**.

| | Built around | Its tree |
|---|---|---|
| CRM | What a donor **buys** | Cause, project, item, with a segment and a bundle on the price |
| Salesforce | Where money is **booked** and what it must **achieve** | Gift designation, outcome, outcome activity, program, benefit |

Salesforce did not build a second catalogue. It **stored the CRM's catalogue inside its programme objects**, by putting a CRM ID on five of them. That is the crosswalk below, and it is where the misalignment sits: those objects were designed to describe people being served, and they are being used to describe things for sale.

The programme objects that look like OUTCOMES (enrolment, benefit assignment) are there, but they carry no MWF fields at all. Delivery in Salesforce is done somewhere else: on Cases.

## 2. The crosswalk (confirmed by the ID fields)

Each Salesforce field below is an external ID, unique, 24 characters.

| CRM record | CRM table | Salesforce object | Field holding the CRM ID |
|---|---|---|---|
| Cause | `crm_causes` | **Outcome** | `CRM_Cause_Id__c` |
| Project | `crm_projects` | **Program** | `CRM_Project_Id__c` |
| Post (an appeal page) | CMS posts | **Program** (the same object) | `CRM_Post_Id__c`, `CRM_Post_Category__c` |
| Segment | `crm_setting_segments` | **Program Cohort** (child of one Program) | `CRM_Segment_Id__c` |
| Item | `crm_items` | **Benefit Type** | `CRM_Item_Id__c` |
| Bundle | item bundles | **Outcome Activity** | `CRM_Bundle_Id__c`, `Bundle_Quantity__c` |
| Recurring plan | `crm_subscriptions` | **Gift Commitment** | `CRM_Subscription_Id__c` |
| Order | `crm_transaction` | **Gift Transaction** | `Website_Order_Id__c` (plain text, not unique) |
| Order line | `crm_transaction_detail` | **Gift Transaction Designation** | None |
| Donor | `crm_donors` | **Account** | None |
| Website (legal entity) | `crm_setting_websites` | **Legal Entity** | Sent as `entityId` |

Each of the six catalogue objects also has a second field of the same shape starting `fep_` (`fep_Item_Id__c`, `fep_Segment_Id__c` and so on). **We do not know what system "fep" is.** Please tell us.

The **Outcome Activity** is the hub. One activity points to an Outcome (cause), a Program (project or post), a Program Cohort (segment), a Benefit (item) and a default Gift Designation, and carries the flags `Is_Implementable__c`, `Is_Sponsorship_Item__c` and `Need_Plate_Name__c`. A gift line in Salesforce points to **one** Outcome Activity and one Gift Designation, and to nothing else from the catalogue.

## 3. Where they are misaligned

| # | Misalignment | CRM | Salesforce | What it causes |
|---|---|---|---|---|
| 1 | **Five keys against one** | A line holds five separate IDs: cause, project, item, segment, bundle | A line holds one Outcome Activity, which stands for one combination of those five | Every combination that can be sold must exist as an activity first. A new combination has no home. This is very likely why there are 478 activities, and why activity names change from month to month |
| 2 | **A bundle is the key of an activity** | A bundle is a multiple of an item (Full Cow = 7 parts). Most lines have none | The activity's CRM key is the **bundle** ID | A line with no bundle has no bundle ID to match on. How is its activity found? (question 1) |
| 3 | **A segment belongs to one program** | A segment is a global setting, used on any item's price | A Program Cohort is a child of **one** Program, and its CRM segment ID must be unique | One segment (Most Affordable) used under two projects cannot be stored twice. (question 2) |
| 4 | **Program means two things** | Project and post are different records, and a line has both | Both are stored as a Program | A line with a project and a post has two candidate programs |
| 5 | **Cohort is the wrong word for it** | Segment: a price variation (a place group, a size, a component) | Program Cohort: a group of **people** in a programme, with a member count and a maximum | Staff and reports will read "cohort" as beneficiaries. There is also a separate custom object `Cohort__c` (address, type, status), which looks like the real one |
| 6 | **The line has no shared key** | `crm_transaction_detail.id` | Nothing | Two lines of one item on one order cannot be told apart. OUTCOMES keys a work order on this ID |
| 7 | **The order key is loose** | `crm_transaction.id` | Text, not unique, not an external ID | Nothing stops two gift transactions carrying one order ID. Many 2026 website gifts carry none |
| 8 | **The donor has no shared key** | `donor_id`, one donor per website | `Donor_Id__c` (its own number), `Legacy_Donor_ID__c`, and `Normalized_` name, phone, street and postcode fields | Donors are matched by look-alike details. 63 doubtful pairs in the rehearsal |
| 9 | **"Needs delivery" is set in different places** | On the **item**: `item_feedback` (1 or 2) | On the **activity**: `Is_Implementable__c`. On the **benefit type**: `Implementation_Type__c` | Three switches that can disagree. The CRM's value is not sent in contract v1 |
| 10 | **"Has a plate" is set in different places** | On the item: `item_platename` | On the activity: `Need_Plate_Name__c` | As 9 |
| 11 | **Plate name and tribute** | One field, `tribute_names`, for both | `GiftPlateName__c` on the line. Contract v1 sends `tributeNames` | A dedication ("in memory of") can arrive as a plate name |
| 12 | **Order status** | Pending, 2 Paid, 3 Failed, 4 Refunded, 5 Cancelled | Unpaid, Pending, Paid, Failed, Fully Refunded, Written-Off, Canceled, Held by Representative, plus a "partially refunded" tick | The CRM cannot say part refunded, written off, or cash held by a rep |
| 13 | **Plan status** | `pending`, `active`, `past_due`, `paused`, `cancelled` | Draft, Active, Failing, Paused, Lapsed, Closed | `past_due` is Failing and `cancelled` is Closed, by guess. Nothing in the CRM means Lapsed. The CRM sends its own word |
| 14 | **Payment method** | 5 modes | 25 values | Fine one way (CRM to Salesforce). Not reversible |
| 15 | **Quantity** | Whole number | Number with 2 decimals | Explains quantities like 0.40 seen in the files |
| 16 | **Sponsorship** | No flag. A sponsorship is an item with a monthly price that runs until cancelled | `Is_Sponsorship_Item__c` on the activity | The CRM cannot say which items are sponsorships |

**The root of it is rows 1 to 4.** The CRM sends the five IDs on every line (`itemId`, `itemSegmentId`, `itemBundleId`, `projectId`, `causeId`, `postId` in contract v1), but Salesforce keeps only the activity it resolved them to. The originals are gone from the line. If the resolution picks the wrong activity, or makes a new one, nobody can see it afterwards.

## 4. Does Salesforce's programme model follow OUTCOMES?

In shape, yes. In use, no.

| OUTCOMES | Salesforce object | Used for that in this org? |
|---|---|---|
| Benefit (what is delivered) | Benefit Type, Benefit | **Yes**, but as the catalogue: Benefit Type is the CRM item |
| Project | Program | **No**: it holds the CRM project and post |
| Cluster (a branch, region or classroom) | Program Cohort | **No**: it holds the CRM segment. `Cohort__c` may be the real one |
| Enrolment (a child in a place) | Program Enrollment | **Not customised.** Stock fields and stock statuses only, no MWF field |
| Allocation (this gift pays for this child) | Benefit Assignment | **Not customised.** No link to a gift or a donor |
| A delivery of the benefit | Benefit Disbursement | Not looked at |
| Partner | Account, record type **Vendor Account** | **Yes**: `Vendor_ID__c`, `Capacity_Per_Month__c`, `Vendor_Districts__c` |
| Work order | Case, record type **Water4All Implementation** | **Yes**, for water only |
| Batch | Case, record type **Water4All Batch** | **Yes**, for water only |
| Saving up towards one outcome | `Implementation_Funding__c` (the Implementation Fund) | **Yes**, for water only. Its `Item__c` is an Outcome Activity |
| Progress phases | Case status | **Yes**, see section 5 |

So the part of Salesforce that really does OUTCOMES' job is the **Case**, built for one product. The programme objects have the right names but are being used as a product catalogue. Nothing in what we read links a sponsor's gift to a sponsored child.

That is not a criticism of the Salesforce build: it had to put the catalogue somewhere, and Nonprofit Cloud has no "item" object. But it means "Salesforce already follows the OUTCOMES framework" is true of the object names and not yet of the data.

## 5. What Salesforce does better, worth borrowing

| From Salesforce | What it is | For OUTCOMES |
|---|---|---|
| **Case status path for one delivery** | Registered, Plate Confirmed, Allocated, Ordered, Evidence In, Evidence Verified, Report Ready, Donor Informed | Very close to our phases. "Evidence Verified" before "Report Ready" is our review step, named better |
| **Case status path for a batch** | Draft, Order Sent, In Progress, Evidence Complete, Verified, Reported, Final Payment, Closed | Worth setting beside our batch's own states: these say where a batch really is |
| **Three rules on that path** | Status must move in order. A plate name is needed before ordering. A closed delivery cannot be reopened | Worth deciding which of these we want as rules |
| **Held by Representative** | A gift status: the money is with a rep, not yet banked | We treat a gift as paid or not. This is the honest third state for cash, and work should not start on it |
| **Failing, then Lapsed** | Two plan states: payments are failing, then the plan has lapsed | Matches our "behind, within grace" and "released". Their words are clearer |
| **Enrolment statuses** | Applied, Waitlisted, In Progress, Completed, Withdrawn, Denied | Worth checking ours against these. Waitlisted is a child waiting for a sponsor |
| **Recertification** | A benefit can be set to be checked again every so many months | Our yearly "is this child still eligible" check has no home today |
| **Capacity per month, and districts, on a vendor** | Fields on the Vendor Account | Capacity and area would make our suggested partner smarter |
| **Unit of measure** | A record on Benefit Type | We hold units as a number only |
| **Legal entity on every record** | Gift, commitment, case and fund each name the legal entity | We have organisation. A second legal entity inside one organisation is not modelled |
| **Head Account** | Who a gift rolls up to | Close to our Group and credit chain |

**Roles and permissions.** We expected to learn the most here and found the least. The role hierarchy holds two roles (Managing Director, System Admin) and one custom profile was visible (Admin User - Restricted). Access is granted through permission sets, almost all of them Salesforce's own. So there is no MWF role design in Salesforce to copy. What Salesforce has as a **mechanism**, and OUTCOMES lacks, is two things: hiding a single **field** from a role (we have this only for partner costs), and limiting a person to **some records** (our planned "where a person works").

## 6. What we suggest

| # | Suggestion | Who |
|---|---|---|
| 1 | **Keep the CRM's IDs on the Salesforce gift line**: line, item, segment, bundle, project, cause. Then the activity is a convenience and the facts are never lost | Salesforce, and the CRM adds `lineId` |
| 2 | **Make the order ID an external ID, unique** on Gift Transaction | Salesforce |
| 3 | **Add a CRM donor ID** to the Account, per legal entity | Both |
| 4 | **One home for "needs delivery" and "has a plate"**: the CRM item. Send both in contract v1 and let Salesforce copy them | Both |
| 5 | **Agree the status words** in a small table both teams sign: order status and plan status | Both |
| 6 | **Decide what Program and Program Cohort are for.** If they stay as the catalogue, the real programme (children, places, enrolments) needs another home: OUTCOMES, or new objects | MWF |
| 7 | **OUTCOMES keys on the CRM item ID**, which is also Salesforce's Benefit Type key. One spine for all three systems | OUTCOMES (already so) |

## 7. Questions for the Salesforce developers

1. A line with no bundle: how does Donation Ingestion find its Outcome Activity?
2. A segment used under two projects: how is it stored, given the cohort's segment ID is unique?
3. When no activity matches, is one created, is the gift refused, or does it fall to a default (`Default_Outcome_Activity__c`)?
4. What is "fep"?
5. Is `Cohort__c` the intended object for real cohorts, and is anything in Program Enrollment or Benefit Assignment in use?
6. Is `Website_Order_Id__c` the CRM's `donationId` or its `orderReference`?

## 8. What we did not see

- Any record. Whether an object is in use is judged from its fields, not from counts.
- The Apex code of Donation Ingestion. Rows 1 to 4 are read from the fields, so the questions above need the developers' answer.
- The full list of custom permission sets, permission set groups and profiles: the lists did not read fully.
- Flows, sharing rules and field-level security.
- Custom picklists such as `Implementation_Type__c`, `Intention__c`, `Channel__c`.

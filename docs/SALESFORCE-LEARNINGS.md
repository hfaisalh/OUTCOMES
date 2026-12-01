# What Salesforce does today, and what OUTCOMES should follow

Read on 01/12/26 from Salesforce Setup (object and field names, custom settings and code comments only). No records were opened and nothing was changed. The feature described here is built in Salesforce but, by its own notes, ships switched off.

## 1. A pump funding engine already exists (ticket SF-2152, "Water4All")

This is the same "save up" idea Faisal asked for on 30/11/26 (decision 391).

| Salesforce rule | In plain words |
|---|---|
| One pot per donor, item, currency and legal entity (`Implementation_Funding__c`, key `Donor_Item_Key__c`) | Each donor's own money saves up, per item and per currency |
| Money, not quantity | The pot is money. The line's unit price is ignored, because it made every instalment look like a whole pump |
| One delivery (`Case`, record type "Water4All Implementation") for every full price | Example in their notes: £200 for a £180 pump makes one pump and keeps £20 toward the next |
| First in, first out (`Implementation_Allocation__c`) | Which payment paid for which pump is recorded and never moved later |
| Price from the price list (`Price_List__c`); units fixed when written | A later price change never reopens a funded pump |
| Only gifts that are Paid and dated on or after a cut-over date | Earlier money is entered as an opening balance (`Opening_Quantity__c` times price) |
| A refund never removes a delivery | It leaves the delivery short, to be topped up first |
| A replaced cancellation frees the money | A new delivery with a new code takes it |
| Statuses: Open, Stalled, Closed, Reallocated | A pot can be moved to another item, with a reason |
| Delivery states seen in code: Registered, Cancelled | |

### Settings in use (custom metadata "Implementation Type", record Water4All)

| Setting | Value | OUTCOMES today |
|---|---|---|
| Cut-over date | 01/01/2028 | None |
| Accumulation (save up) | On | Agreed, not built |
| Stall days | 90 | Agreed as 15, the grace days (decision 394) |
| Batch cap | 15 | Batch size, 10 unless a partner has its own |
| Programme code, code length | WFA, 5 digits | The same codes appear in the pump spreadsheet batch names |
| Next-batch gate | On | None |
| Verification sample, creative sample | 10%, 10% | Random quality visits, parked (decision 385) |
| Donor report template | "Water4All Donor Report" | OUTCOMES templates |
| Admin fee | 2,500 (currency not shown) | OUTCOMES does not manage money |

### Names on a plaque
The latest plate name on the funding gifts is used. Up to 40 characters it is confirmed with the donor (status Pending). Longer, it is marked **Needs Shortening** and the donor's text is kept. The only donor message configured is "Plate Name Confirmation".

## 2. Differences to settle before OUTCOMES builds saving up

| Question | Agreed for OUTCOMES | Salesforce does | Suggestion |
|---|---|---|---|
| When is a pot stalled? | 15 days after a missed payment | 90 days | Ask which is right. "Behind" at 15 and "stalled" at 90 could both be kept |
| Which price? | The price on the first payment towards the pump | The price list price when the delivery is made | Follow Salesforce, so the two never disagree |
| Money before a cut-over | Count from 2026, matched to the spreadsheet | Opening balance, then count from 01/01/2028 | Ask which system owns saving up until 2028 |
| Pot key | Donor and item | Donor, item, currency, legal entity | Add currency and entity |
| Who creates the delivery? | OUTCOMES | Salesforce (Case) | Decide the owner before any sync. Two engines would make two pumps |

## 3. Other things learned

- Delivery records are Cases of two record types: **Water4All Implementation** (one delivery) and **Water4All Batch** (deliveries ordered together under one vendor order). This matches OUTCOMES' gift and batch.
- Case fields include an implementation code, a legacy code (the spreadsheet's), size code, plate status and channel, media folder link, vendor account and legal entity references.
- Gift commitments carry `CRM_Subscription_Id__c`, `Direct_Debit_No__c` and `Google_Sheet_Detail__c`. A Direct Debit number would join plans far better than the pattern of amounts and dates used now. It is not in the export loaded into OUTCOMES: **ask for it in the next export**.
- Gift lines carry `GiftPlateName__c`, `Intention__c`, `Quantity__c`, `Unit_Price__c` and `Recurrence_Type__c`. Plate name and recurrence type are worth adding to the export.
- The programme model (Program, Cohort, ProgramEnrollment, Benefit, BenefitAssignment) is the target for sponsorships.
- An item needs delivery when its benefit type has an implementation type. OUTCOMES' "implementable" tag matches this.

## 4. Questions for the administrator or developer

1. Is the funding engine switched on yet, and when is go-live?
2. Is 01/01/2028 the real cut-over date, or a placeholder?
3. Which system should create pumps from saved money, Salesforce or OUTCOMES?
4. Can the export include the Direct Debit number, plate name and recurrence type?

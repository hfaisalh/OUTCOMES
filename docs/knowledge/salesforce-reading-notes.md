# Salesforce reading notes (raw)

The working notes behind the other Salesforce articles: field names, picklist values and rules exactly as read on 04/12/2026. For looking things up, not for reading through. No personal data.

## Ingestion contract v1 (DonationIngestionRequest)
- POST /v1.0/donation-ingestion, 1..200 donations. Duplicate key donationId -> GiftEntry.CRM_Donation_Id__c (unique). X-Correlation-Id header echoed and logged (API_Request_Log__c).
- Donation: donationId, orderReference, entityId (Legal_Entity__c.CRM_Entity_Id__c), channel, orderStatus, orderDate, paymentDate, currencyCode, totalAmount, payment{method,gateway,transactionId,fee,last4}, donor{isOrganization,title,firstName,lastName,organizationName,email,phone,address,consent{email,sms,post,phone}}, giftAid, taxPayer, howDidYouHear, donorMessage, internalNote, items[].
- Item: itemName, post, cause, project, postCategory, itemSegment, itemBundle (NAMES, matched), intention, quantity, unitAmount, totalAmount, tributeNames, subscription{subscriptionId, installmentNo, amount, intervalUnit day|week|month|year, installmentLimit, startDate}; ids itemId, postId, causeId, projectId, postCategoryId, itemSegmentId, itemBundleId "optional, kept for tracing only".
- NOT in contract: the CRM line id (crm_transaction_detail.id); a CRM donor id; item_feedback; item code; plate flag; rep; site beyond entityId.
- Required per item: cause, post, intention, positive totalAmount, quantity>=0, unitAmount>=0. Items must add up to totalAmount. Max 50 items.
- Accepted values (CRM may send only these): channel Website | Centre | Point of Sale. payment.method Unknown | Credit / Debit Card | PayPal | Online Transfer | Apple Pay | Google Pay. intention Sadqah | Zakat | General. orderStatus Paid | Failed | Refunded | Cancelled (pending not sent; orders paid in another order not sent). Status map: Paid->Paid, Failed->Failed, Refunded->Fully Refunded, Cancelled->Canceled. Title alias miss->ms.
- Stored on Gift Entry: Donation_Type__c 'Donation', Donor_Record_Type__c (Person Account | Organizational Account), Legal_Entity__c, Channel__c, Gift_Transaction_Status__c, Payment_Gateway__c, Gateway_Reference__c, Donation_Date__c (orderDate), GiftReceivedDate (paymentDate else orderDate), Website_Order_Id__c = orderReference, Legacy_Reference_No__c = orderReference, Gift_Aid_Status__c, Tax_Payer_Status__c, Can_Email/SMS/Post/Call__c (Yes/No/N/A), Donor_Message__c, Description__c (internalNote), CRM_Items_JSON__c (names only), CRM_Donation_JSON__c (whole donation).
- Acknowledgment: paid or refunded donation marked Sent by Email on received date: "the CRM thanks the donor itself, so Salesforce must not thank them again".
- Results per donation: CREATED (queued), DUPLICATE, INVALID (contract or Salesforce rule REJECTED), FAILED (resend).

## Background job (DonationProcessingQueueable)
1 DonationEnricher: Bank Account (required, table WEB-MAP-Bank Account by WEB-EntityId + WEB-Gateway), Outreach Source (optional, WEB-MAP-Outreach Source by WEB-HowDidYouHear). Country also via lookup. Only blank fields filled.
2 DonationDesignationBuilder: 7 names -> WEB-MAP-Outcome Activities -> SF-OutcomeActivity name -> one activity (trim lower) -> its default Gift Designation. "No Data" for blanks. Any item fails => whole entry fails. Message tells staff to add the row and process again.
3 DonationPlanService.split: an entry paying a plan gets schedule fields; a donation paying more than one plan, or plans plus one-off items, is SPLIT into parts: one per plan line plus one for one-off lines. Parts are Gift Entries linked by Parent_Gift_Entry__c, share one Batch_Deposit__c; only the first keeps the gateway fee. "A Gift Transaction belongs to one commitment".
4 ProcessGiftEntries.
- choose(): payment of a plan that has a commitment (by CRM_Subscription_Id__c) links to it and its schedule and donor; else the entry is a "Recurring Donation" that creates commitment, schedule, default designation. A plan new in a run is created by its earliest payment; others deferred to next run.
- Plan fields: Recurrence_Type__c (open-ended or fixed), Recurring_Amount__c, Schedule_Type__c 'Recurring', day 31 = last day of month, Commitment_Type__c 'Pledge', Formal_Commitment_Type__c 'Written', Due_Date__c. PERIOD: day Daily, week Weekly, month Monthly, year Yearly.

## Plan status API (DonationPlanStatusService)
- { subscriptions: [...] } 1..25. pending->Draft, active->Active, past_due->Failing, paused->Paused, cancelled->Closed, completed->Closed. Reason kept in Status_Reason__c (cleared when a change arrives without one).
- Nonprofit Cloud schedule rules: Paused needs a PauseTransactions schedule, Active/Failing a CreateTransactions one; schedules may not overlap, cannot end before last payment due, cannot change type once they have payments. While a payment is due today or later the change is FAILED with the date it works from. Draft for a plan with payments is REJECTED.
- NOT_FOUND when the plan's first payment has not been processed.

## Other facts from class descriptions
- Bundle: designation pointing at Outcome Activity of record type 'Bundle' is replaced by the bundle's Parent activity, quantity = current * parentQuantity (BundleOutcomeActivityHandler). Applies to Gift Transaction Designation and Gift Default Designation.
- GiftTransactionDesignation: standard GiftDesignationId filled with hidden unique placeholder; real one in Gift_Designation__c (same designation needed more than once on one transaction).
- GiftTranxDesignationRebuildService: designations auto-created from a commitment's default designations lack custom fields; deleted and recreated complete.
- Only one default Outcome Activity (Default_Outcome_Activity__c) and one default Gift Designation (IsDefault).
- Gift naming: "<Donor> - <Currency> <Amount> - <Date or Status>".
- GiftAidDeclarationService: Gift_Aid_Status__c Yes rolls up to donor: Declaration_Date__c, Decl_Valid_From__c (earliest minus five years), Decl_Valid_To__c.
- ExchangeRate: Daily_Exchange_Rate__c from currencyapi.com (GBP based) with a backup provider, daily; stamped as Exchange_Rate__c + Exchange_Rate_Source__c on GiftCommitment, GiftTransaction, GiftRefund, GiftEntry, Opportunity, Order, Batch_Deposit__c, into the home currency of the record's Legal Entity, by date.
- Hijri: per Legal Entity calendar (Hijri_Calendar_MetaData__c); stamped on GiftTransaction and GiftCommitment; moon sighting correction flow adds or removes the 30th and shifts all later dates, then re-stamps gifts.
- Address clustering: Account and ContactPointAddress stamped with Cluster / Zone / Region from address (metadata driven).
- Donor matching: score 0..100, token Jaro-Winkler on names; nameScore >= 66 confirming; CONFIDENT or REQUIRES_REVIEW; exact overrides for external ids (Legacy, CRM, Salesforce); placeholder-name detection; org with member; warnings in Donor_Processing_Warning__c.
- Events: Event__c, Event_Registration__c -> CampaignMember; QR code PNG from bwip-js.
- CodeSequenceService: yearly restarting codes e.g. key WFA-S-26 (programme-size-year) for Water4All implementation, batch and site codes.
- Error_Log__c, API_Request_Log__c.
- Water4All funding engine SF-2152 (5 parts): key = DonorId|OutcomeActivityId|CurrencyIsoCode|LegalEntityId; platform event Implementation_Funding_Change__e (publish after commit); Implementation_Type__mdt per implementable type with Cutover_Date__c; only items whose Benefit -> BenefitType Implementation_Type__c matches; a line counts when gift Paid and dated on/after cutover; one implementation (Case) per full Implementation Price of unused money; Funding_Sequence__c, Funding_Key__c (key#sequence); Implementation_Allocation__c rows = which money funded which implementation, stable FIFO, never moved by later money; Implementation_Funding__c per key (Donor_Item_Key__c), Closed and Reallocated left alone; nightly reconcile; feature flags ship inactive (SF-2145).

## Water4All funding engine in detail (read from all 7 classes' documentation)
- Trigger path: gift line (GiftTransactionDesignation) or gift transaction change -> ImplementationFundingKeyService publishes keys on platform event Implementation_Funding_Change__e (field Funding_Keys__c, one key per line, max 500 keys per event, publish after commit) -> ImplementationFundingEventTriggerHandler -> ImplementationFundingService. Feature flag "ImplementationFunding" ships inactive (SF-2145). Nightly reconcile (A7) catches up.
- Key = DonorId|Outcome_Activity__c|CurrencyIsoCode|Legal_Entity__c. ONE DONOR per funding record: money of different donors is never pooled.
- Implementable item: gift line's Outcome Activity -> Benefit -> BenefitType.Implementation_Type__c equals an Implementation_Type__mdt row's Implementation_Record_Type__c (e.g. "Water4All Implementation"), which also names the Case record type. Type row fields: Cutover_Date__c, Accumulation_Enabled__c, Code_Number_Length__c.
- A line counts when its gift is Paid and dated on/after Cutover_Date__c. Effective amount = gift CurrentAmount x line Amount / sum of the gift's line amounts (so a part refund reduces each line pro rata).
- MONEY, NOT QUANTITY: pool = opening balance (Opening_Quantity__c x price) + effective amounts. One implementation costs the Price_List__c price of the item in the gift's currency. The line's Unit_Price__c is NOT used ("every screen in the org derives it from the amount, a £15 monthly line carries £15, so counting by it made every instalment a whole pump"). With several price rows the oldest wins; differing prices are logged for Finance. No price: nothing created.
- Accumulation_Enabled__c off: each source counts only in whole implementations; the rest stays as remaining.
- Example in code: £200 for a £180 pump = one implementation funded by £180, £20 Remaining Amount "toward the next pump or to reallocate". 12 x £15 toward £180 = exactly 1.
- Implementation = Case: Type 'Implementation', Status 'Registered' at creation, 'Cancelled' possible; owner queue Water4All_Programme; Subject "Donor Name - Benefit Type - Implementation Code"; Funding_Sequence__c; Funding_Key__c = key#sequence (unique); code from CodeSequenceService prefix "programme code - size code - two-digit year" e.g. WFA-S-26, number length default 5.
- Plate name: latest plate name of the gift lines that fund it. Up to 40 characters -> Confirmed_Plate_Name__c with Plate_Status__c 'Pending'. Longer -> left blank, Plate_Status__c 'Needs Shortening', the donor's text kept in Description for the officer.
- A refund never removes or regresses an implementation: it leaves its allocation short (shortfall flag is ticket SF-2153). A "Replace" cancellation frees the money; a replacement gets a new sequence and code.
- Implementation_Allocation__c: which money funded which implementation. Stable FIFO. Row status Active | Reversed. Source 'Gift' | 'Opening Balance'. Allocation_Key__c = (gift line Id or OPENING)-CaseId. Units fixed when written (amount / price then), so a later price change never reopens a funded implementation. Rows never deleted.
- Implementation_Funding__c: Donor_Item_Key__c, status Open | Closed | Reallocated (the last two untouched by the engine), Total Funded Amount, Implementation Price, Allocated Amount, Remaining Amount (formula), Funded Quantity, count of non-cancelled implementations, last contribution date. Gift line lookup Implementation_Fund__c (display only). LegalEntityIdentifier__c stamped by a before-save flow (SF-2154).
- Lines whose unit price or quantity change are recomputed ("Finance can agree a discounted price after entry, for example £100 for one £180 pump") though the calculator currently ignores unit price.

## Misalignment candidates from this
- Salesforce funds an implementation from ONE donor's money (key holds the donor). AMAL Platform lets several donors' gifts share one outcome (DECISIONS 341) and counts UNITS, not money.
- Salesforce creates the implementation itself (a Case) the moment money reaches a price. AMAL Platform creates a work order per gift line and an outcome at Allocate. Two systems would each create "the pump" for the same gift.
- Salesforce counts from Price_List__c per currency; AMAL Platform from units per outcome on the workflow or item. The CRM has its own price list lines (crm_variantsdetail).
- Plate name max 40 with a status; AMAL Platform tribute up to 500, no status.
- Case statuses (Registered ... Cancelled) vs AMAL Platform phases.

## Whole-org facts (from analysing all 143 working classes)
- Inbound REST endpoints: /v1.0/donation-ingestion, /v1.0/donation-plan-status, /v1.0/resolve-donor. That is all.
- Outbound callouts: only currency rates (named credentials CurrencyAPI, CurrencyAPI_Backup) and QR code images. Nothing calls the CRM back. Nothing mentions AMAL Platform or a report-back.
- A donation already on file (same donationId) is answered DUPLICATE and nothing is saved: so a status change after the first send (a refund or cancellation of a donation already sent as Paid) cannot arrive through this API. There is a separate "Gift Refund" flow for staff.
- The API is disabled for the setup sign-in used (API_CURRENTLY_DISABLED), so everything was read through setup screens.
- Custom metadata: TriggerSetting__mdt (a switch per feature per trigger: ExchangeRate, HijriDates, Naming, GiftAid, BatchDepositRollup, Currency, ImplementationFunding, DefaultDesignations, PlaceholderRebuild, BundleOutcomeActivity), Implementation_Type__mdt, Clustering_Data__mdt.
- Platform event: Implementation_Funding_Change__e.
- Scheduled: ExchangeRateScheduler. Batch: HijriCalendarShiftBatch, HijriGiftRestampBatch, QrCodeGenerationBatch.
- Invocable from flows: GetRecordsForFlow, ManageGiftDesignations, ManageHijriCalendarDate, ProcessGiftEntries.
- Objects queried by code (count of queries): Account 13, GiftCommitment 5, GiftTransaction 5, OutcomeActivity 5, GiftTransactionDesignation 5, ContactPointEmail/Phone/Address 4 each, GiftEntry 4, GiftDesignation 4, Hijri_Calendar_MetaData__c 4, Legacy_Donor__c 4, Legal_Entity__c 4, Daily_Exchange_Rate__c 3, Batch_Deposit__c 2, Case 1, Implementation_Allocation__c 1, Implementation_Funding__c 1, Price_List__c 1, Code_Sequence__c 1, Bank_Account__c 1, CalculationMatrixRow 1, GiftRefund 1, Event__c, Event_Registration__c. NOT queried anywhere in code: Program, ProgramCohort, ProgramEnrollment, BenefitAssignment, BenefitDisbursement, Outcome, Cohort__c.

## Custom objects (31)
API Request Log; Auctioned Asset (child of Asset); Bank Account; Batch Deposit; Budget; Budget Line; Budget Period; Code Sequence; Cohort; Daily Exchange Rate; Error Log; Event; Event Contact Role; Event Expense; Event MDF; Event Registration; Event Ticket Definition; Expense ("One record per actual spend. Can exist without a budget"); Google Sheet Detail ("stores the google sheets names and their links, used to identify that the donor or transaction belongs to which sheet"); Head Account; Hijri Calendar MetaData; Implementation Allocation (child of Case; "Which gift line funded which Water4All implementation, and how much... Never edited by users"); Implementation Fund; Legacy Donor (child of Account; "Represents the QuickBooks Donor Identifiers"); Legacy Item (child of Outcome Activity); Legal Entity; Price List (child of Outcome Activity; "stores the latest price list of products/items on the bases of multiple currencies"); Room; Session; Speaker; Venue.

## Flows (70), the ones that matter here
- Process Gift Commitments (except CRM plans): replaces the standard Coordinate Gift Commitment Processing flow; processes each open commitment daily (next instalment, current schedule, Paused/Lapsed/Failing/Active and auto-close). CRM plans are excluded: the CRM owns their status.
- Implementation Plate Confirmation: makes sure every Water4All plate name is confirmed with the donor and keeps moving if the donor never replies; starts when an implementation becomes Registered with a donor.
- Implementation Confirm Plate Name: quick action on a Water4All Implementation Case: records the plate decision (Plate Status), the confirmation channel and the final plate name, closes the plate Tasks.
- Gift Refund; Manage Delete Gift Refund.
- Order: Auto Create Gift Transaction and Transaction Designation; Opportunity: Create Gift Transaction on Secured Commitment.
- Custom - Process Gift Entries; Custom - Process Gift Batch; Manage Gift Entry (+ Screen); Custom - Manage Gift Designations; Launch Gift Batch Processing Flow; Gift Batch - Update Review Count.
- Batch Deposit Gift Transaction Assignment / Removal.
- Auto create MDF From Gift Transaction Designation (events).
- GT and GC Record Type Match Validation; Gift Commitment / Opportunity / Order Currency Change Check Validation; Gift Transaction Ticketing Order Guard.
- Auto Update LegalEntity / Legal Entity Identifier On <object> (17 flows, one per object).
- Auto Create Contact Points & Consents Records From Account (also creates Legacy Donor records); Contact Point Address/Email/Phone Sync with Account.
- Schedule Job RFM Score; DPE Processing Scheduled Flow (Data Processing Engine, daily); Update Exchange Rates.
- Hijri Date Updation Screen.
- Events: about 14 flows (tickets, registrations, auctions).

## Fields and picklists read 04/12/2026
- Case custom fields: Benefit__c (lookup Benefit), Confirmed_Plate_Name__c Text(40), Funding_Key__c Text(80) unique, Funding_Sequence__c, Implementation_Code__c Text(30) external id unique, Implementation_Fund__c (lookup), Legacy_Code__c Text(30) external id, Legal_Entity__c, Legal_Entity_Batch_Reference__c Text(50), Legal_Entity_Identifier__c AND LegalEntityIdentifier__c (two picklists of the same label), Legal_Entity_Reference__c Text(50) unique, Media_Folder_URL__c, Plate_Confirmation_Channel__c, Plate_Status__c, Size_Code__c (formula), Special_instructions__c (long text), Vendor_Account__c (lookup Account).
- Case.Status (21 values): Escalated, New, Registered, Plate Confirmed, Allocated, Ordered, Evidence In, Evidence Verified, Report Ready, Donor Informed, Draft, Order Sent, In Progress, Evidence Complete, Verified, Reported, Final Payment, Closed, On Hold, Cancelled. (Two generations of a path live side by side: Registered > Plate Confirmed > Allocated > Ordered > Evidence In > Evidence Verified > Report Ready > Donor Informed; and Draft > Order Sent > In Progress > Evidence Complete > Verified > Reported > Final Payment > Closed.)
- Case validation rules: Enforce_Sequential_Status_Progression, Implementation_Gate_Plate_Name, Water4All_Closed_Cannot_Be_Reopened, Water4All_New_Record_First_Status.
- Case.Plate Status: Pending, Needs Shortening, Confirmed, Changed, No Reply. Plate Confirmation Channel: Phone, WhatsApp, SMS, Email, In person, Other.
- Case.Type: Problem, Feature Request, Question, Implementation.
- OutcomeActivity custom fields: Bundle_Quantity__c, CRM_Bundle_Id__c, Default_Case__c (picklist: Animal Sacrifice Case, Sponsorship Case, Water Pump Case; validation Require_Default_Case_When_Implementable), Default_Designation__c, Default_Outcome_Activity__c, Event__c, fep_Bundle_Id__c, FullID__c, Is_Implementable__c, Is_Sponsorship_Item__c, Legacy_Item__c (long text), Need_Plate_Name__c, Parent_Outcome_Activity__c, Program_Cohort__c.
- GiftTransactionDesignation custom fields: Case__c (lookup Case), Converted_Amount__c, Description__c, FullID__c, Gift_Designation__c, GiftPlateName__c Text Area(255), Implementation_Fund__c, Intention__c, Outcome_Activity__c, Quantity__c Number(8,2), Recurrence_Type__c (One-Time, Monthly), Unit_Price__c.
- Intention (7): Qurbani, Sadqah, Zakat, General, Other, Gift, Aqeeqah. The CRM API accepts only Sadqah, Zakat, General.
- BenefitType custom fields: CRM_Item_Id__c, fep_Item_Id__c, Implementation_Type__c (one value: Water4All Implementation), Is_MDF__c, Size_Code__c. Benefit: Head_Account__c.
- GiftEntry: 93 custom fields. Notable: CRM_Donation_Id__c Text(255) external id unique; CRM_Donation_JSON__c; CRM_Items_JSON__c; CRM_Subscription_Id__c Text(50); Direct_Debit_No__c Text(40); fep_Item_json__c; Forum__c (HO, IND, MBL, MQI, MSL, MWF, MWL, MYL); Google_Sheet_Detail__c; Inter_Entity_Transaction__c; Legacy_Customer_Job__c; Legacy_Donor_ID__c Text(24); Legacy_Reference_No__c Text(20); Legacy_Rep__c Text(50); Legacy_Transaction_ID__c Text(50); Parent_Gift_Entry__c; Receipt_No__c Text(15); Website_Order_Id__c Text(255); Responsible_Person__c (lookup Account); Affiliation__c; donor match fields (score, status CONFIDENT | PROBABLE | NO_MATCH | REQUIRES_REVIEW, strategy, candidates); User_Review__c (In Review, Reviewed); cheque fields; shipping fields.
- GiftEntry.Donation Type: Transaction, Commitment Fulfillment, Commitment, Recurring Commitment, Recurring Transaction (labels; the code uses 'Donation', 'Recurring Donation', 'Payment').
- GiftEntry.Channel (20): Bank, Card Machine, Evo Machine, Zettle Machine, Website, Centre, Point of Sale, Facebook, JustGiving, EventBrite, Recurring Schedule, Instagram, CAF, Cash, LaunchGood, Head Office, FR Event, Partners, Rentals, Foreign. The CRM API accepts Website, Centre, Point of Sale.
- Payment Gateway: SagePay, PayPal, Stripe.
- Gift Transaction Status (8): Unpaid, Paid, Failed, Fully Refunded, Written-Off, Canceled, Pending, Held by Representative.
- GiftEntry.Type (account type list): Donor, Community Centre, Internal Partners, Partner, Customer, ... 

## Setup pages read on 05/12/2026 (structure only)
- Custom metadata types: five. ApiKey (never opened: it holds keys), Clustering Data, Implementation Comms, Implementation Type, Trigger Setting.
- Clustering Data fields: Country, Postcodes, City, Zone, Cluster, Region. The first 200 rows are one per country, with Postcodes, City, Zone and Cluster all "Anonymous" and Region a continent (Asia, Europe, Africa, North America, South America, Australia, Antarctica) or "Middle East" or "United Kingdom". There is also a row whose country is "Anonymous". More rows follow the first 200 (not read): where a postcode-level cluster would be, if any exists.
- The rows of Implementation Comms, Implementation Type and Trigger Setting are not open to the sign-in used ("Insufficient Privileges"). Not worked around.
- Storage Usage (the page with record counts for each object) is not open to the sign-in used either.
- Permission sets: the list opens. The first page (37 rows) holds only sets supplied by Salesforce with a licence. The custom sets and who the integration user is are still to read.

# What does Salesforce's own code do?

**Short answer.** MWF's Salesforce has 294 Apex classes: 143 that do work and about 150 tests. They fall into eight groups. The two that matter most to the CRM and Amal Platform are **Donation Ingestion** (how a CRM donation becomes a gift) and the **Water4All funding engine** (how gifts become implementation work).

Read on 04/12/2026 from Setup, Apex Classes, signed in as a setup user. Read only. Each class's own description was read for all 143; the classes marked **read in full** were read line by line.

## The groups

| Group | Classes | What it does |
|---|---|---|
| **Donation Ingestion** (CRM to Salesforce) | `DonationIngestionEndpoint`, `DonationIngestionRequest`, `DonationIngestionResponse`, `DonationIngestionService`, `DonationMapper`, `DonationItem`, `DonationProcessingQueueable`, `DonationEnricher`, `DonationDesignationBuilder`, `DonationLookupTables`, `DonationReprocessService`, `CrmApiSupport`, `APIRequestLogger`, `LookupTableService` | The CRM posts 1 to 200 donations to `/v1.0/donation-ingestion`. Each is saved as a **Gift Entry** and queued. A background job then fills the bank account and outreach source from lookup tables, builds the designations from the items, records recurring plans, and processes the entry into a gift |
| **Recurring plans** (CRM to Salesforce) | `DonationPlanService`, `DonationPlanStatusEndpoint`, `DonationPlanStatusRequest`, `DonationPlanStatusResponse`, `DonationPlanStatusService`, `GiftCommitmentsHandler`, `GiftCommitmentTriggerHandler` | One CRM plan is one Gift Commitment, found by `CRM_Subscription_Id__c`. The CRM charges every payment and sends each as its own donation. A second endpoint takes the plan's status each time it changes |
| **Gift entry processing** | `ProcessGiftEntries`, `GetGiftEntriesRecords`, `ValidateGiftEntryHandler`, `GiftEntryTriggerHandler`, `GiftTransactionsHandler`, `GiftDesignationsHandler`, `GiftDesignationsWorkAroundHandler`, `ManageGiftDesignations`, `GiftTranxDesignationRebuildService`, `BundleOutcomeActivityHandler`, `SoftCreditsHandler`, `RelatedRecordsHandler`, `GiftNamingService`, `GiftTransactionCurrencyService` | Turns a Gift Entry (typed by hand or from the API) into a Gift Transaction, its designations, a commitment where there is one, and soft credits |
| **Donor matching** | `ResolveDonorApiController`, `ResolveDonorService`, `DonorResolutionHandler`, `DonorResolutionProcessor`, `DonorSearchPrep`, `DonorSearchHandler`, `DonorScoringEngine`, `DonorNameMatching`, `DonorStatusEvaluator`, `DonorUpsertService`, `DonorNormalizationService`, `DonorDataLoader`, `DonorRelationshipService`, `OrgWithMemberResolutionService`, `AccountNormalizationHandler`, `ContactPointNormalizationService` | Finds whether a donor already exists by email, phone, address and name similarity (a score from 0 to 100), creates or updates the Account, and marks doubtful matches for review. There is no shared donor key with the CRM |
| **Water4All funding engine** (ticket SF-2152) | `ImplementationFundingService`, `ImplementationFundingConfig`, `ImplementationFundingCalculator`, `ImplementationFundingRecords`, `ImplementationCaseService`, `ImplementationAllocationService`, `ImplementationFundingKeyService`, `ImplementationFundingEventTriggerHandler`, `CodeSequenceService` | Adds up a donor's paid gift lines for an implementable item, and creates one implementation (a Case) for each full price reached. Records which money funded which implementation |
| **Money and dates** | `ExchangeRateService`, `ExchangeRateImportService`, `ExchangeRateScheduler`, `HijriDateService`, `HijriCalendarShiftBatch`, `HijriGiftRestampBatch`, `ManageHijriCalendarDate`, `GiftAidDeclarationService`, `BatchDepositRollupHandler` | Stamps an exchange rate on every money record from a daily table; stamps a Hijri date on every gift; rolls Gift Aid declarations up to the donor; rolls gifts up to a bank deposit batch |
| **Events** | `EventRegistrationService`, `QrCodeFileService`, `QrCodeGenerationBatch` | Event registrations become campaign members; a QR code file is made for each event and registration |
| **Plumbing** | `TriggerHandler` and one `...TriggerHandler` for each object, the `...Selector` classes, `ErrorLogger`, `SingleDefaultEnforcementService`, `AddressClusteringService`, the Communities and Site controllers | One trigger per object; one class per object for queries; an error log; one default enforced; addresses stamped with a cluster, zone and region |

## What this code shows that a screen does not

1. **A CRM donation is not a gift at once.** It is a Gift Entry first, with the whole CRM donation kept as text (`CRM_Donation_JSON__c`) and its items as text (`CRM_Items_JSON__c`). The gift is made by a background job. A donation can therefore be accepted by the API and still fail afterwards.
2. **The duplicate key is the CRM's donation ID** (`CRM_Donation_Id__c` on the Gift Entry, unique). That key is on the entry, not on the gift.
3. **Plan statuses are translated by code**: pending is Draft, active is Active, past_due is Failing, paused is Paused, cancelled and completed are both Closed. So Salesforce cannot tell a cancelled plan from a completed one.
4. **A bundle is replaced by its parent.** When a designation points at an Outcome Activity of record type Bundle, code swaps it for the bundle's parent activity and multiplies the quantity. The bundle itself is not kept on the gift line.
5. **The real designation is in a custom field.** Salesforce will not allow the same Gift Designation twice on one gift, and MWF needs that. So the standard field is filled with hidden placeholder records and the real value is in `Gift_Designation__c`.
6. **Each legal entity has its own Hijri calendar**, corrected by hand after a moon sighting, which re-stamps every later gift.
7. **Exchange rates are stored daily** for every pair of active currencies and stamped on each record by its date.
8. **The funding engine is water only today**, switched on by a setting for each implementable type, with a cutover date before which gifts do not count.

**How sure.** Confirmed: read in the code. Where a point says "read in full", every line was read; otherwise the class's own description was read.

**Sources.** Salesforce Setup, Apex Classes, 04/12/2026. See also [SALESFORCE-MISALIGNMENT-BRIEF.md](../SALESFORCE-MISALIGNMENT-BRIEF.md).

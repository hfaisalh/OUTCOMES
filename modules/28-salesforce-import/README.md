# 28 Salesforce import

**Purpose:** the Salesforce preset (DECISIONS 386). Turns two Salesforce export files into the same feed the CRM files make, so gifts held only in Salesforce (Direct Debit, standing order, bank, cash, centre) can be fulfilled, without bringing in a gift twice.

**Inputs:** (1) the gift lines report, one row for each designation, with Website Order Id and benefit name; (2) the gift designations report with the Is Implementable? column. Plus the gifts already saved, and the person's choices.

**Outputs:** feed rows, a count of every line (loaded or why not), the lines to check, the benefits and what each becomes, donors who may be the same person, and what an undo may remove.

**Decisions:** DECISIONS 386. Only implementable lines. The same gift is the same CRM order number and a date within 7 days. Recurring plans are worked out from payments. Nothing doubtful loads by itself. DECISIONS 403: donors who may be the same are found from every CRM order and asked about in Needs attention (`donor-match.ts`, `donor-join.ts`). DECISIONS 407: donors only on the old website are named from the Legacy donations export with donor columns. DECISIONS 405: email, phone and postcode are compared in the browser (`donor-contacts.ts`) and clear matches are joined by themselves. Not built: linking children from the sponsorship list.

**How to test:** `npx vitest run modules/28-salesforce-import`. Invented data only. Never commit a real export.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| adapter.ts | turns the two Salesforce export files into feed rows, so everything after it (work orders, items, workflows, Needs attention) is the same as for the CRM... |
| cause-project.ts | reads a Salesforce activity name as a cause and a project (DECISIONS 497) |
| donor-contacts.ts | reads email, phone and postcode from the Salesforce reports and the CRM Donors export, and says whether two donors' details are the same (DECISIONS 405) |
| donor-join.ts | keeps the answers to "is this the same donor?" and moves the Salesforce gifts to the CRM donor, or back again (DECISIONS 403) |
| donor-match.ts | finds Salesforce donors who are probably a CRM donor, from every order in the CRM files (the current site and the old one), and failing that by name... |
| files.ts | recognises the two Salesforce export files by their column headings, and says in plain words what is missing (DECISIONS 386) |
| lookalikes.ts | finds Salesforce gifts that are probably gifts the CRM files already brought, although no order number says so (DECISIONS 388) |
| matching.ts | recognises what Salesforce and the CRM both hold: the same gift, the same donor and the same benefit (DECISIONS 386) |
| plans.ts | works out recurring sponsorship plans from the payments, because many have no plan record in Salesforce, and finds the sponsorship payments that need a... |
| split-parts.ts | puts back together a monthly payment that Salesforce recorded as two or more lines on one day, for example 20 and 30 in January where 50 is paid every other... |
| undo.ts | says which uploaded Salesforce lines may be taken out again (DECISIONS 386) |
<!-- files:end -->

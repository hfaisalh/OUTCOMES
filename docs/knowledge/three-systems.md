# What are the three systems and what is each one for?

**Short answer.** The CRM takes the donation. Salesforce is the record of donors and money. Amal Platform makes sure what was promised is delivered and reported back. None of them does another's job.

| System | What it is for | What it holds | What it does not do |
|---|---|---|---|
| **MWF CRM** | Taking donations from the websites, reps and events | Orders, order lines, items, prices, recurring plans, donors | Delivery, beneficiaries, reports |
| **Salesforce** (Nonprofit Cloud) | The record of donors, gifts and money for the whole organisation | Accounts, gift transactions, gift commitments, designations, campaigns | Day-to-day delivery (except water projects, as Cases) |
| **Amal Platform** | Fulfilment and donor feedback | Work orders, partners, projects, beneficiaries, allocations, progress, reports | Money. Donor contact details |

**How data moves today.**

- CRM to Salesforce: every donation, through Salesforce's Donation Ingestion.
- CRM to Amal Platform: the gifts that need feedback, through the CRM's Outcomes API (or exported files).
- Salesforce to Amal Platform: only by exported files, for gifts that are in Salesforce and not in the CRM.
- Amal Platform to CRM: a delivery status (report-back). Built, not switched on for a Stage.
- Amal Platform to Salesforce: nothing yet.

**How sure.** Confirmed: read in the CRM's code, Salesforce's setup and Amal Platform itself.

**Sources.** `CLAUDE.md`; [SYSTEMS-COMPARISON.md](../SYSTEMS-COMPARISON.md); [CRM-API-BRIEF.md](../CRM-API-BRIEF.md); DECISIONS 23 to 31, 467.

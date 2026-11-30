# Module 1e: CRM export adapter (stopgap)

## Purpose
Until the CRM has a feed view or API (`docs/CRM-FEED-SPEC.md`), run OUTCOMES on files from the CRM's **Export Centre** (DECISIONS 42). The adapter turns them into feed rows, so everything after it (reading the feed, work orders, categories) is unchanged.

## Inputs
Three CSV exports, with the Export Centre's own column labels:
| Export | Columns used |
|---|---|
| Donation lines (paid) | Line ID, Item Name, Item Code, Intention, Instalment no, Subscription ID, Order Quantity, Order Reference, Order Status, Source, Currency, Item Cost, Payment Gateway, Merchant, Donor ID, Payment Date, Period, First Name (Billing), Last Name (Billing), Total Amount (optional) |
| Catalogue items | Item SKU, Feedback type |
| Recurring plans | Plan ID, Instalments planned, Until cancelled. Opening order ID links a plan to its opening line (with Donation ID in Donation lines). Optional columns the adapter reads: Site, Legacy plan, Donor ID, Currency, In the CRM since |
| Legacy donations (optional) | Legacy ID, CRM donor ID, Status, Paid date, Recurring, Currency, Amount (native), Site. With it, `old-site.ts` tells each carried-over plan what it already paid on the previous website: a summary only (count, first and last date, total, ambiguous when two plans could own the orders). See DECISIONS 269 |
| Catalogue prices (optional) | Item SKU, Bundle, Quantity. Gives each bundle its parts, and each one-off line the months it covers (the instalment plan length). Tick Item Bundle in Donation lines too |

Contact, address, Gift Aid and card columns are never read, even if present.

## Output
Feed rows (`FeedRow`) and a list of issues, plus plain counts. Joins: item code = Item SKU gives the trigger; Subscription ID = Plan ID gives the instalment count.

## Rules in short
- "Feedback report" in the catalogue means the item needs feedback. Anything else does not.
- A line is recurring when it has a Subscription ID (not 0) or its Period is not "One-time".
- A plan until cancelled gives no count, a limited plan gives its planned number, a missing plan gives no count. The feed reader shows no count on a recurring line as "Indefinitely".
- Dates `dd/mm/yyyy hh:mm` become `YYYY-MM-DD hh:mm:ss`.

## Known limits of the export
No centre column, no deleted or replaced markers, no line total. Replaced orders cannot be detected.

## How to run it on real files
**In the app (recommended):** run `npm run dev`, open `/app/`, and on Work orders choose the three files in "Use your own CRM export files". They are read in the browser only, nothing is uploaded or saved. Any order works, and Recurring plans is optional. A ready feed file also works.

**On the command line:**
1. Put the three CSVs in `real-data/crm-exports/` as `donation-lines.csv`, `catalogue-items.csv`, `recurring-plans.csv`. That folder is ignored by git. Never commit real exports.
2. `npm run feed:from-exports` writes `real-data/crm-feed.csv` and prints counts only.

## How to test
`npm test`. Tests use the invented `samples/export-*.csv` files.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| catalogue-list.ts | lists every item of the CRM's catalogue, with or without a feedback trigger, so another system's benefits can be matched to items that exist (DECISIONS 387) |
| compact.ts | packs feed rows into a small table for sending to the server, and unpacks them |
| export-adapter.ts | turns the CRM Export Centre's files (Donation lines, Catalogue items, Recurring plans) into feed rows in the shape of docs/CRM-FEED-SPEC.md, so OUTCOMES can... |
| old-site.ts | finds the payments a carried-over recurring plan already had on the previous website (DECISIONS 269), from the CRM's Legacy donations export, and summarises... |
| site.ts | turns the CRM's site (the website a gift was given on: UK, USA, Norway, and others to come) into a short country code, so every gift carries where it came... |
<!-- files:end -->

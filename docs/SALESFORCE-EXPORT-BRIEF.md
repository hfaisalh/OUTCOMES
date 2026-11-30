# Salesforce export request (for the Salesforce administrator)

We are moving ongoing sponsorships and feedback work into OUTCOMES, our fulfilment system. Some of it is only recorded in Salesforce, for example Direct Debit, bank, cash and cheque gifts. Please prepare the four files below.

## What the administrator has confirmed (30/11/2026)

| Item | Where it is |
|---|---|
| Implementable items | Tagged on outcome activities and benefit types |
| Website order ID | On donation records, the website id: it is the CRM order id |
| Website subscription ID | On commitments, the CRM subscription id field |

## Exported 30/11/2026 (kept for the record: what a repeat export needs)

1. **Gift lines** (File 2) with the **website id** and Gift Transaction ID added.
2. **Commitments** (File 3): every recurring gift, with CRM subscription id, Legacy Donor ID, status, next due date, outcome activity and benefit.
3. **Codes** (File 4): outcome activities and benefit types with their implementable tag.

## Quickest way: start from reports you already have

Column headings read from these saved reports on 30/11/2026. Copy them (do not change the shared ones), then add what is missing.

| For | Start from | It already has | Please add | Please remove |
|---|---|---|---|---|
| File 2, gift lines | **Implementable Transactions - Last Week** | Outcome Activity Name, Gift Transaction Name, Completion Date, Donor Legacy Donor Name, Donor Account Name, Head Account Name, Benefit Name, Program Name, Quantity, Total Received Amount, Gift Plate Name | Account ID, Gift Transaction ID, Status, Currency, Payment Method, Channel, Legacy Reference No., Website order ID, Gift Commitment ID, Designation name; date range from 1 January 2025 | Donor Email, Donor Phone |
| File 2, extra columns | **Gift Batch Upload Report** | Legacy Reference No., Donation Date, Status, Payment Method, Channel, Bank Account Name, Campaign, Google Sheet Number, Gift Designation, Outcome Activity | (use it to check the above) | Billing Address, Gift Aid Status |
| File 1, donors | **Accounts Report** | Legacy Donor ID, Legacy Donor Name, FullID, Account Name, Account Record Type | Account ID, CRM donor ID if held | Person Account First Name, Last Name |
| File 3, commitments | **Commitment By Type** and **Paid Commitment Report** | Commitment Name, Type, Status, Schedule Type, Due Date, Legacy Transaction ID, Campaign, Designation | Account ID, amount, currency, frequency, start, end, next due, instalments, outcome activity | |

Please also tell us **which filter makes a gift "implementable"** in that report: it is the list we need.

## Rules for every file

- **CSV, UTF-8**, one header row. Dates as `YYYY-MM-DD`.
- Include the Salesforce **IDs**, not only the names, so the files can be joined.
- **Do not include** email, phone, postal address, date of birth, bank or card details, Gift Aid details or internal notes about a donor.
- If a column we ask for does not exist, say so and tell us where that information is kept. Do not leave it out silently.
- Hand the files over through our secure shared folder, not by email or chat.

## Which gifts

Gifts for anything that owes the donor a report or a delivery: orphan, Hifz, school, college and other sponsorships, water pumps, houses, masjids, animal sacrifices, and any other designation or outcome activity of that kind. Tell us which designations you included.

## File 1: `donors.csv`

One row for each donor who appears in files 2 or 3.

| Column | Notes |
|---|---|
| Account ID | |
| Legacy donor ID | We believe this is the 6 digit number used in our sponsorship spreadsheets (`Legacy_Donor_ID__c`). Please confirm |
| Donor display name | Name only |
| Donor type | Individual, organisation or community centre |
| CRM donor ID | If Salesforce holds the website CRM's donor ID. The new website integration does not send one |

## File 2: `gift-lines.csv`

One row for each gift **line** (one designation on one gift), from **1 January 2025** to today.

| Column | Notes |
|---|---|
| Gift transaction ID, line ID | |
| Account ID | |
| Gift date, status | Include failed, refunded and cancelled, marked as such |
| Line amount, currency, quantity | |
| Designation ID and name | |
| Outcome activity ID and name | |
| **Child or beneficiary ID** | For sponsorships, the ID such as `A-0365` or `H-0123`, wherever it is recorded |
| Plate name or "on behalf of" name | |
| Legacy reference number | `Legacy_Reference_No__c` |
| **Website donation ID and order reference** | The website sends both (`donationId`, `orderReference` in the "CRM to Salesforce Integration" API contract v1). Please tell us which fields hold them (is one `Website_Order_Id__c`?). This tells us which gifts came from the website, so they are not counted twice |
| Payment method, channel, bank account name | Name of our receiving account only |
| Commitment ID | For recurring gifts and pledges |
| Community centre, rep | Name or ID |

## File 3: `commitments.csv`

Every recurring gift and pledge that is active, paused, or ended since 1 January 2025.

| Column | Notes |
|---|---|
| Commitment ID, Account ID | |
| Type | Recurring or pledge |
| Status | Tell us the exact status words used |
| Amount, currency, frequency | |
| Start date, end date, next due date, last paid date | |
| Number of instalments, and number paid | Empty when open ended |
| Payment method | For example Direct Debit, standing order |
| Website subscription ID | The website sends `subscriptionId` and `installmentNo` for its recurring plans |
| Designation and outcome activity | |
| Child or beneficiary ID | As above |

## File 4: `codes.csv`

The list of designations and outcome activities: ID, name, parent or group, and whether it is still used.

## Please also answer

1. Where is the **child ID** of a sponsorship recorded in Salesforce, if at all?
2. How do **Direct Debit** payments get into Salesforce, and how often?
3. Which gifts come from the website CRM, and how can they be told apart?
4. How is a stopped or failed recurring gift shown?
5. How many rows are in each file? (So we can check nothing was cut off.)
6. For each column, its Salesforce API name.
7. From which date has the website integration (contract v1) been live, and were earlier gifts sent another way?

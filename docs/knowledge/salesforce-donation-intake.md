# How does a CRM donation get into Salesforce?

**Short answer.** The CRM posts it to Salesforce. Salesforce saves it as a **Gift Entry** and answers at once. A background job then turns the entry into a gift. So a donation can be accepted and still fail a few moments later, usually because a mapping row is missing.

## The steps

| Step | What happens | If it goes wrong |
|---|---|---|
| 1 | The CRM posts 1 to 200 donations to `/v1.0/donation-ingestion`, with its own ID for the call in the header | A call with no ID, a bad body or too many donations is refused whole (400). Nothing is saved |
| 2 | Each donation is checked against the contract | **INVALID**: the data must be fixed. Do not resend it unchanged |
| 3 | Each good one is saved as a Gift Entry, with the whole donation kept as text | **DUPLICATE**: already on file for that donation ID, nothing saved. **FAILED**: a passing fault, resend with the same ID |
| 4 | The answer goes back: one result per donation, in order | |
| 5 | A background job fills the bank account from the legal entity and payment gateway | No row for that pair: the entry fails until the row is added |
| 6 | It finds each item's Outcome Activity from seven names (item, cause, post, post category, project, segment, bundle) | No row, or two activities of that name, or an activity with no default designation: **the whole donation fails** |
| 7 | It records any recurring plan, splitting a donation that pays more than one plan into several entries | |
| 8 | The entry is processed: the donor is matched or created, the gift and its lines are made | A doubtful donor match is marked for review |

## What the CRM may send

| Field | Accepted values |
|---|---|
| Channel | Website, Centre, Point of Sale |
| Order status | Paid, Failed, Refunded, Cancelled. Pending orders are not sent |
| Payment method | Unknown, Credit / Debit Card, PayPal, Online Transfer, Apple Pay, Google Pay |
| Intention | Sadqah, Zakat, General |
| Plan interval | day, week, month, year |

Salesforce has more values for its own staff. The CRM is limited to these.

## What is not sent, and matters

- The CRM's **line ID**. A Salesforce gift line cannot be tied to a CRM line.
- The CRM's **donor ID**. Donors are matched by email, phone, address and name.
- Whether the item **needs feedback**. That switch is what makes a work order in Amal Platform.
- The **rep**, and a "held by a rep" status.

## Fixing a failed entry

The message on the entry says which row is missing. Add it in App Launcher, Business Rules Engine, Lookup Tables (or set the field on the entry), then press Process. Only blank fields are filled again, so a fix made by hand is kept.

## Three things that surprise people

1. **A donation cannot be updated.** A second send with the same donation ID changes nothing. A refund after sending is done by hand in Salesforce.
2. **One order can be several gifts.** A donation paying two plans becomes two entries and two gift transactions sharing one bank deposit.
3. **The CRM thanks the donor.** Every paid or refunded CRM donation is marked acknowledged in Salesforce, so Salesforce does not thank them again.

**How sure.** Confirmed: read in the code on 04/12/2026 (`DonationIngestionRequest`, `DonationMapper`, `DonationIngestionService`, `DonationProcessingQueueable`, `DonationEnricher`, `DonationDesignationBuilder`, `DonationPlanService`).

**Sources.** [SALESFORCE-MISALIGNMENT-BRIEF.md](../SALESFORCE-MISALIGNMENT-BRIEF.md) section 3.1; [salesforce-reading-notes.md](salesforce-reading-notes.md).

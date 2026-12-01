# Audit: what the larger Salesforce and CRM data showed

Run on 01/12/26 on the MWF Rehearsal organisation (415 CRM gifts and 3,309 Salesforce gifts, 2026 only) and on the Salesforce files. Counts only: no names or donor numbers are kept here.

## 1. Fixed

| Found | Fix |
|---|---|
| 14 gifts flagged with long lists of missing instalments, all joined plans (the CRM numbers its payments on its own) | Gaps are looked for within each plan number's run (decision 397) |
| Joining a plan that had already taken in a later one overwrote the later plan's number | Each payment keeps the CRM's number (decision 390). The 25 affected were restored |
| A monthly payment collected as £20 and £30 became three plans | Same-day parts that add up are one payment (decision 392). One case in the files |
| Monthly sponsorship payments not marked recurring became one-off gifts | Joined by pattern (decision 389) |
| CRM orphan payments of £70 counted as one unit | 6 set to 2 units by hand, as Faisal asked |
| 43 continuation questions in one long table | Grouped, with a Yes for the listed same-amount ones (decision 398) |

## 2. Open: needs a decision

| # | Found | How many | Why it matters | Suggestion |
|---|---|---|---|---|
| A | **Salesforce Orphan Sponsorship at £70 with one unit** | 100 payments, 28 plans (9 active), 7 donors | Only one child is allocated where the donor pays for two | Set units to 2 for the 9 active plans, as done for the CRM ones |
| B | Other unusual sponsorship amounts in Salesforce | £45 x15, £30 x11, £420 x3, and a few over £4,000 | May cover several children or months | Check the list before allocating |
| C | **Plans paid twice every month** (for example the 1st and the 15th) | 3 active plans | Probably two sponsorships held as one | Look at them; split if two |
| D | One donor and item with several active plans | 18 donor and item pairs, one with 7 | Usually several children; check none is a copy | Spot check |
| E | Hifz and CRM plus Salesforce plans for the same donor | 2 pairs | Possible double entry | Check these two |
| F | Pump payments that match neither price nor instalment | 41 payments (£15, £25, £45, £50 monthly, some one-offs) | Each is treated as a whole pump | Saving up (see SALESFORCE-LEARNINGS.md) |
| G | Pump one-offs at the instalment price (£18, £45) | 11 | Each would make a pump | As F |
| H | Large pump payments of £3,000 and £1,000 | 4 | Not a catalogue price | Check what they are |
| I | One-payment "plans" that stopped | 256 | Direct Debits with a single payment in 2026 | Confirm they ended; they are parked |
| J | Website gifts not in the CRM files | 240 (168 orphan) | Not loaded | Ask why the CRM files lack them |
| K | Single payments worth 3 or more months | 118 | Held | Decide how many months each covers |
| L | Salesforce quantities that look like amounts or shares | 15 (for example quantity 30.00 or 0.40) | Held | A data entry matter for Salesforce |
| M | Donors who may be the same person in both systems | 63 | Two donor records | Tick the sure ones at upload |
| N | CRM and Salesforce gifts on the same day, item and amount | 6 groups | Possible copies not caught | Salesforce holds a second record without an order number: check |
| O | Stopped plans last paid 46 to 90 days ago | 18 | May be late rather than stopped | Compare with the bank |

## 3. Held back at upload (not loaded)

| Reason | Lines |
|---|---|
| Not tagged implementable | 26,787 |
| Website gift the CRM files do not have | 240 |
| Already brought by the CRM files | 236 |
| Not paid | 149 |
| Several months in one payment | 118 |
| Looks like a CRM gift | 91 |
| Dated before 2026 | 41 |
| May belong to a plan | 35 |
| Unusual quantity | 15 |
| Part of a payment recorded in two lines | 1 |

## 4. What would make the next upload better

1. The **Direct Debit number** from the gift commitment: it joins a donor's payments exactly, instead of by amount and date.
2. **Commitment status** (active, paused, cancelled): today it is guessed from the last payment.
3. **Plate name** and **recurrence type** from the gift line.

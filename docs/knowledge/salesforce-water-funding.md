# How does Salesforce decide a water pump is funded?

**Short answer.** It adds up one donor's paid money for one item, in one currency, under one legal entity. Each time the total reaches the price of a pump, it creates an **implementation**: a Case. It counts money, not units, and it never pools two donors' money.

## The sum

| Part | Rule |
|---|---|
| Whose money | One donor, one item (Outcome Activity), one currency, one legal entity. That is the key |
| Which gifts count | Paid, and dated on or after the cutover date set for the type |
| How much a line counts | Its share of what is still paid on the gift, so a part refund reduces each line in proportion |
| The price | From Salesforce's own Price List, for the item in the gift's currency. With several rows, the oldest wins |
| The line's own unit price | **Not used.** Every screen derives it from the amount, so a £15 monthly line says £15 and would look like a whole pump |
| Money before the cutover | An opening balance, counted first |

**Example from the code.** £200 for a £180 pump: one implementation funded by £180, and £20 remaining toward the next pump. Twelve payments of £15 toward £180: exactly one.

## The implementation (a Case)

- Type Implementation, status **Registered**, owned by the Water4All programme queue.
- A code such as WFA-S-26 followed by a number: programme, size, two-digit year. Numbers restart each year.
- Subject: donor name, benefit type, implementation code.
- A link back to the funding record, and from each gift line to it.

## What it never does

- It never moves money from one implementation to another because later money arrived.
- It never deletes an allocation. A reversed one is kept as history.
- A refund never removes an implementation. It leaves it short, to be flagged.
- A later price change never reopens a funded implementation: units are fixed at the price of the day.

## The plate name

- Up to 40 characters, with a status: Pending, Needs Shortening, Confirmed, Changed, No Reply.
- A longer name is never cut. The officer agrees a shorter one with the donor.
- The officer gets a task due in 7 days and reminders on days 2 and 5. On day 7 with no reply, the status becomes No Reply and the implementation moves on.
- The stages from Plate Confirmed onward need a confirmed plate name.

## The status path

Registered, Plate Confirmed, Allocated, Ordered, Evidence In, Evidence Verified, Report Ready, Donor Informed, Closed. Also On Hold and Cancelled. A status may only move to the next stage. A closed case cannot be reopened. A named permission lets a person bypass the gates.

A batch (a Case of another record type) starts at Draft and has its own path: Draft, Order Sent, In Progress, Evidence Complete, Verified, Reported, Final Payment, Closed.

## How this differs from AMAL Platform

| | Salesforce | AMAL Platform |
|---|---|---|
| Counts | Money against a price | Units against units per outcome |
| Donors | One at a time | Several may share one outcome |
| Creates the delivery | When money reaches a price | When a gift that needs feedback arrives, then at Allocate |
| Who delivers | A vendor a person picks on the case | A partner chosen by project order, capacity and due diligence |
| Covers | Water only | Every workflow |

Both would create a record of the same pump. Which system owns delivery is a decision for MWF.

**How sure.** Confirmed: read in the code and flows on 04/12/2026. Whether the engine is switched on was not read: its switches ship off.

**Sources.** Classes `ImplementationFundingService` and its five parts; flows "Implementation Plate Confirmation" and "Implementation Confirm Plate Name"; [SALESFORCE-MISALIGNMENT-BRIEF.md](../SALESFORCE-MISALIGNMENT-BRIEF.md) group D.

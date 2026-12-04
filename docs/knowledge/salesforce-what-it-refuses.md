# What will Salesforce refuse to save?

**Short answer.** Salesforce has rules on its gift, commitment, entry and case records. A record that breaks one is refused with a message. Anything sending data into Salesforce has to respect them.

## On a gift (Gift Transaction)

| Rule | Message in plain words |
|---|---|
| A donor is required | |
| A donation date is required | |
| The donor must be the commitment's donor | When the gift belongs to a commitment |
| The legal entity must be the donor's legal entity | One donor belongs to one legal entity |
| The currency must match its commitment, entry, order and bank deposit | |
| "Held by Representative" needs an Affiliation | The rep's organisation must be named |
| Acknowledgement channel and status go together | Both, or neither |
| The record type must agree with its commitment's | |

## On a recurring gift (Gift Commitment)

A donor is required. The legal entity must be the donor's. The currency must match its opportunity, order and entry. Acknowledgement channel and status go together.

## On a Gift Entry

| Rule | Detail |
|---|---|
| A person | Needs a last name. Organisation name and forum must be empty |
| An organisation or household | Needs an organisation name |
| A centre | Needs an organisation name and a forum |
| A gift linked to a commitment | Needs a due date on or after the start date |
| A recurring gift | Needs a recurring amount, and a transaction day when monthly |
| A first payment different from the recurring amount | The status must be Unpaid |
| A phone number | Must be 7 to 15 digits, with an optional plus sign and brackets |

The three donor rules apply only when no donor is chosen and no legacy donor ID is given.

## On an implementation or batch (Case)

| Rule | Detail |
|---|---|
| Start | A new implementation starts at Registered, a new batch at Draft |
| Order | A status moves only to the next stage. No skipping, no going back |
| Closed | A closed record cannot be reopened |
| Plate name | Plate Confirmed and every later stage need a plate name with status Confirmed or Changed |

On Hold and Cancelled may be entered and left at any stage. A permission called Implementation Bypass Gate Rules lets a person past all four.

## On an Outcome Activity

An implementable activity should have a default case. That rule exists but is **switched off**.

**How sure.** Confirmed: each rule's formula and message was read on 04/12/2026.

**Sources.** Salesforce Setup, validation rules of each object; [salesforce-reading-notes.md](salesforce-reading-notes.md).

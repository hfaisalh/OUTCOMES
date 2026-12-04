# Module 4b: Commitments

## Purpose
Groups the work orders into commitments, and `gifts.ts` turns them into the rows of the Gifts list (DECISIONS 77), which replaced the separate Commitments page. The list is one compact line per gift with symbols and a details window (DECISIONS 78). A commitment is each recurring gift as one record: all its paid instalments grouped by subscription id, with "paid out of planned", the parts per instalment and anything odd (DECISIONS 53). Read only. It prepares the ground for allocation without allocating anything.

## Inputs
The saved work orders (excluded ones are left out).

## Outputs
- A list of commitments, those needing a look first: subscription, supporter, item, parts, paid of planned, first and last paid date, the line ids.
- One-off payments for per-period items are built by `oneOffCommitments` and `allocatable` for the Outcomes tab only. They cover the months of the item's plan from the month paid and free their parts after (DECISIONS 64). They are not listed here.
- A list of recurring lines with no subscription id, each with suggested commitments (same supporter and item, nearest date first).

## Rules
- Needs a look: a gap in instalment numbers, a plan that starts late (the export begins part way through it), instalments with different parts, or lines that disagree on supporter or item.
- A suggestion links nothing. A person checks the CRM.
- Units are shown on the page, not in the module: the category's setting for how an instalment counts decides whether an instalment is a month or a share of a whole (DECISIONS 52, 58), with `unitsForCommitment` in Module 2. A category without the setting shows no units.

## How to test
`npm test`. `commitments.test.ts` is pure and shows each rule on invented work orders.


## Catch-up payments (DECISIONS 84)
`catch-up.ts` spots a payment that looks like it covers more than one instalment (worth 2 to 6 times the usual value), suggests the months it fills (a gap first, else the months before), and counts covered months. A person applies or dismisses each suggestion. Tests: `catch-up.test.ts`.


## Gifts that need a person (DECISIONS 129)
`parts.ts` marks gifts of the CRM's Custom Amount item for manual allocation, and nothing else. No price is checked: an item's price is fixed in the catalogue, so a payment of an item is a unit at whatever price it was paid. A person decides each custom amount gift. Tests: `parts.test.ts`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| catch-up.ts | finds recurring payments that look like a catch-up (one payment that covers more than one instalment, for example a failed month taken together with the... |
| chosen-benefit.ts | gives one gift a benefit by hand (DECISIONS 384), for a gift whose CRM item cannot say what is owed, such as "where most needed" |
| commitments.ts | groups work orders into commitments |
| continuation.ts | notices that a new recurring plan may be an old one carried on, for example after a donor changed their Direct Debit details, and applies a person's answer... |
| gifts.ts | turns work orders (one per paid line) into gifts for one list (DECISIONS 77) |
| parts.ts | the parts of a gift, and the gifts that need a person (DECISIONS 129) |
| pay-rules.ts | the numbers OUTCOMES uses to read payments, which an organisation can change on the Rules page (DECISIONS 391, 395) |
| plan-totals.ts | one figure for what a recurring gift has paid, whatever system each payment came through (DECISIONS 484): the payments held here plus the ones found on the... |
| stage.ts | works out which stage of its workflow a gift is in now (DECISIONS 141, 142), from what is known about it: whether it has a workflow, whether it is funded,... |
<!-- files:end -->

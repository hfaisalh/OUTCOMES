# How does a funder's lump sum become work?

**Short answer.** A funder's payment reaches AMAL Platform from the CRM like any gift, but it does not become work by itself. It waits as a funder payment, a person counts it on one of the funder's proposals, and the proposal's payment terms decide what work it releases.

## How AMAL Platform knows a gift is a funder's

Each funder has its own price list (catalogue) in the CRM, with the prices agreed with that funder. On the funder's Details tab in AMAL Platform there is a field, **CRM price list ID**. A gift bought on that price list, or moved onto it by hand in the CRM, is that funder's payment.

The item is the same item wherever it is priced. An item is built once in the CRM's items list; a catalogue only gives it a price. So a funder's catalogue never makes a second copy of an item.

As with every gift, only one that asks for feedback reaches AMAL Platform.

## What happens when it arrives

1. It appears under **Funder payments waiting**, at the top of Gifts and of Proposals. It makes no work order.
2. AMAL Platform suggests the proposal it pays: the one the gift names, or the funder's proposal whose next payment expects that amount. If it cannot tell, a person chooses.
3. A person presses **Count as its payment**. The payment is now on the proposal and names the gift, so it cannot be counted twice.
4. The payment term it pays releases its work: so many units of a line, or so many months of a sponsorship line. That work goes to each item's usual workflow, with the funder as the supporter.

## When there is no proposal yet

The payment waits and says "No proposal for this funder yet". Nothing is released. Make the proposal, then count the payment on it.

## When the payment comes before its payment term

It is counted and waits. The proposal's Payments tab says what the money could cover at the proposal's own prices, in whole units, and fills that into "Add a payment term". Change it if needed, add the term, and send the amendment to the funder. When the funder approves, the waiting payment pays that term and the work is released. Nothing is entered twice.

What a payment releases is always written in a payment term. It is never worked out from the money alone, so a part payment never buys half an item.

## Prices

A proposal copies the price when a line is added. A later change to the funder's catalogue never changes a proposal already agreed. Prices are never converted between currencies: a payment in a currency other than the proposal's is not counted from the list, and is recorded by hand on the proposal.

## A gift moved to another price list

Every gift keeps the price list it sits on and the one it was moved from. If a gift is already in work as an ordinary gift and is then moved onto a funder's price list, nothing is changed: it is held for review on Gifts, and a person decides.

## Not there yet

The CRM does not yet send a gift's new price list after a move, or a proposal ID on a gift, and the funders' price list IDs are empty. Until then funder payments are recorded by hand on the proposal's Payments tab, as before.

**How sure.** Confirmed in AMAL Platform (rules and tests, with invented data). Not yet tried with a real CRM gift, because no funder has a CRM price list ID.

**Sources.** DECISIONS 414, 505; `modules/29-proposals/arrivals.ts`; [crm-outcomes-api.md](crm-outcomes-api.md).

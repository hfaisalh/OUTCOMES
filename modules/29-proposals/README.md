# 29 Proposals

**Purpose:** B2B funding (DECISIONS 414). A **funder** (a B2B organisation, or one of MWF's sister entities) agrees a **proposal**: items from the funder's own price list, quantities, payment terms. Implementing **partners** price the lines and MWF chooses one per line. Each payment the funder makes releases the work orders its payment term covers, into each item's own workflow, exactly like a public gift of that item.

**Words:** Funder = who pays. Partner = who implements on the ground. Never the same.

**Inputs:** the requests of the Proposals screens (`prp-*`) and the partner's answer to a price request (`prq-answer`), applied by `applyProposalAction` in `actions.ts`.

**Outputs:** the proposals (`config.proposals`: funders with catalogues, proposals with lines, versions, tranches, payments, quotes, log, close-out), and the **releases**: feed lines the server runs through the import's `planWorkOrders`, tagged with the proposal, line, tranche and chosen partner.

**Decisions:** DECISIONS 414.
- One catalogue per funder, in its own currency; a line copies its price when added.
- Every change belongs to a version. After approval, a change opens an amendment the funder must approve. Lines are added, never edited: more quantity or a new price is a new line, and an approved line can only be closed at what was released.
- A tranche releases what its terms say (units, or months for a living line), never what the money would buy.
- A living (non-transactional) line is one recurring plan whose payments are the tranches: no new assignment or batch after the first.
- A price request is not an order. Partners confirm work only when it reaches them in a batch.
- Money is for reference: OUTCOMES records payments and leftover decisions, never moves money.

**How to test:** `npx vitest run modules/29-proposals`. The tests use the invented sample in `sample.ts` only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | every request the Proposals screens make (prp-*) and the partner's answer to a price request (prq-answer), applied by one pure function so the server and... |
| approval.ts | the funder's approval of a proposal and of each amendment (DECISIONS 414) |
| arrivals.ts | a funder's payment that arrives from the CRM as a gift (DECISIONS 505) |
| close-out.ts | closing a proposal (DECISIONS 414): what each partner actually spent (from its completion report, PCR), its admin charge, and what happens to money left over |
| funder-access.ts | the roles of a funder's people and what each may do (DECISIONS 417, roles from DECISIONS 421) |
| funder-view.ts | everything a funder's sign-in is given (DECISIONS 417): its own proposals, what is waiting for its approval, the money agreed and received, each line's... |
| funders.ts | the funders and their price lists (DECISIONS 414) |
| proposals.ts | a proposal and its lines (DECISIONS 414): making one for a funder, adding lines from the funder's catalogue, and changing an approved proposal only through... |
| quotes.ts | price requests to implementing partners and the choice of partner for each line (DECISIONS 414) |
| release.ts | the release protocol (DECISIONS 414) |
| sample-funders.ts | the invented funder scenarios of a sandbox (DECISIONS 415): two funders and four proposals at different stages, made with the same rules staff use, so a... |
| sample.ts | an invented funder and proposal for the tests and examples of this module (DECISIONS 414) |
| status.ts | where a proposal stands, in one word for the list and a line for its header (DECISIONS 414) |
| terms.ts | the payment terms of a proposal (DECISIONS 414): its tranches (what each payment is expected to be, what must happen first, and what it releases), the... |
| types.ts | the shapes of the Proposals module (DECISIONS 414): funders with their price lists (catalogues), and proposals with their lines, versions, payment terms... |
<!-- files:end -->

# 39 Source orders

**Purpose:** the third way work starts (DECISIONS 531). Two were built: a gift, and a funder's proposal. The third is the organisation's own money: income, surplus, rent, the proceeds of a property, an admin budget, pooled donations. A **Source** is where that money comes from (a name only, no balance). A **Source order** is the record that starts work paid from a Source: the project, items from the organisation's own items list, how many, the price, who the report goes to. One approver approves it, and that releases the work orders into each item's own workflow, exactly like a gift of that item.

**Words:** Source = where the organisation's own money comes from. Fund keeps its meaning: where the money goes.

**Inputs:** the requests of the Source order screens (`so-*`), applied by `applySourceAction` in `actions.ts`, with what the server knows about projects.

**Outputs:** the saved Source orders (`config.sourceOrders`: Sources, orders, the own price list), and on approval the feed lines the server runs through the import's `planWorkOrders`, each tagged with the order and its Source.

**Decisions:** DECISIONS 531.
- A Source is never removed, only retired.
- An order is changed only while it is a draft. One approver.
- A standing programme has one order a month: copy the approved order to make next month's draft. Monthly support stays one plan.
- A project has one origin: gifts, a funder or a Source. An order is refused for a project that gifts or a funder already pay for.
- Seen only inside the organisation that raised it: nothing here is handed to an organisation that funds this one.
- Money is for reference: no balance is kept and nothing is moved.

**How to test:** `npx vitest run modules/39-source-orders`. The tests use invented names only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | every request the Source order screens make (so-*), applied by one pure function so the server and the tests behave the same (DECISIONS 531) |
| orders.ts | a Source order and its lines (DECISIONS 531): raise one, change it while it is a draft, add and take off lines, approve it, copy it for the next month, and... |
| origin.ts | says what pays for a project (DECISIONS 531): gifts, a funder, or one of the organisation's own Sources |
| release.ts | turns an approved Source order into the lines the import makes work orders from (DECISIONS 531), so each item goes to its own workflow exactly as a gift of... |
| sources.ts | the organisation's list of Sources (DECISIONS 531): add one, rename one, retire one and bring it back |
| types.ts | the shapes of Source orders (DECISIONS 531): the organisation's Sources (where its own money comes from), its own price list, and the Source orders that... |
<!-- files:end -->

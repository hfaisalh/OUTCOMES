# app/gifts

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| gift-actions.ts | the small changes a person makes to a gift's work order from the Gifts list and its window: exclude or restore, the months a payment covers, the months of a... |
| gift-allocation.ts | where gifts are allocated, worked out once for the list and the window |
| gift-benefit.ts | the "Benefit for this gift" box of the gift window (DECISIONS 384), shown for a gift with no workflow, a custom amount, or one already given a benefit |
| gift-cells.ts | the small pieces of a gift row: the project, the item icon, the plan with no end shown as the infinity sign (DECISIONS 119) and the symbols with their... |
| gift-data.ts | the data behind the Gifts list: the columns a person may hide and filter by (DECISIONS 215), sorting, the value of each column for a gift, the filters, and... |
| gift-detail.ts | the window for one gift (DECISIONS 78): everything the list leaves out, the plan, the units, the dates, the payments and the notes |
| gift-money.ts | how a gift's money is shown (DECISIONS 95, 96, 270): whole amounts have no decimals, others keep two, each with its currency symbol, and the value of the... |
| gift-payments.ts | the plan and payments parts of a gift row: the units from the framework's rule for how an instalment counts (DECISIONS 52, 58), the units picture, the... |
| gift-place-events.ts | takes a person to where a gift is worked on (DECISIONS 512) when they press a Stage pill, the "go there" button of the gift window, or a row of a Gifts list... |
| gift-place.ts | says where a gift is worked on now (DECISIONS 512): the page, and the window on it, where a person can move the gift on |
| gift-totals.ts | the Paid and Value figures at the top of a gift's window, as one truth (DECISIONS 484): every payment the plan has made, wherever it came from, with where... |
| gifts-page.ts | draws the Gifts page (DECISIONS 77): one list, one row for each gift |
| history-window.ts | the allocation history windows (DECISIONS 186), small pop-ups so the history does not crowd the gift window or a cluster |
| stage-tracker.ts | shows where a gift is in its journey as a line of steps: done, now and still to come (DECISIONS 404) |
<!-- files:end -->

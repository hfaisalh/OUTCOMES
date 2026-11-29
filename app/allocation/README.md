# app/allocation

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| allocate-page.ts | draws the Allocate page (DECISIONS 175), the rewired Allocation |
| assignment-page.ts | draws the Assignment page (DECISIONS 170), the step where each released gift is handed to a partner |
| confirmation-page.ts | draws the Confirmation page (DECISIONS 231, 243), the step after Assignment where each assigned gift waits for its partner to say yes or no |
| confirmation-rows.ts | the rows of Confirmation (DECISIONS 231, 243): one for each live assignment, with its answer worked out by the rules, and the small pieces both the batch... |
| confirmation-window.ts | groups the assigned gifts into batches (a partner's batch, DECISIONS 203) for the Confirmation page, and draws the window that opens on one batch (DECISIONS... |
| progress-page.ts | draws the Progress page (DECISIONS 232), the step after Allocate where each allocated gift moves through its partner's implementation phases, then Review,... |
| progress-window-session.ts | opens and closes the Progress window (DECISIONS 322) and draws it outside the page, so a redraw after a decision does not lose it |
| progress-window.ts | the window that opens on one gift of the Progress page (DECISIONS 322): what is being reviewed (the gift, who it was for, the partner, what it funds, the... |
| release-approvals.ts | the "Release approvals" tab of the Allocate page (DECISIONS 339): the sponsors who are behind on payment for longer than the grace days, so a manager can... |
<!-- files:end -->

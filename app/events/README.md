# app/events

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| assign-allocate-events.ts | the buttons and lists of the Assignment page (DECISIONS 170) and the Allocate page (DECISIONS 175): run, confirm, reset, unassign, pick a partner or a place... |
| attention-events.ts | the filter chips of Needs attention (DECISIONS 404) |
| backups-events.ts | listens to the Backups card's one button (DECISIONS 470) |
| button-events.ts | the buttons that save a decision: the Agreements tab of the partner window (DECISIONS 343), the release approvals (DECISIONS 339) and the sample setup... |
| change-events.ts | the one listener for fields that change: priority switches, the require-ID setting, tick boxes, the file box, and every setting of the workflows,... |
| crm-connection-events.ts | listens to the CRM connection card (DECISIONS 467, 468): typing the address, Save, Test, Read everything again, Read the catalogue and Remove the... |
| dashboard-events.ts | the switches of the Dashboard's orders card (DECISIONS 409) and the Value or Gifts switch of the river (DECISIONS 411) |
| donor-events.ts | the clicks and file choice for finding and answering the same donor (DECISIONS 403) |
| drag-events.ts | drag and drop: an item chip onto a category or Unsorted, and a waiting gift onto a place (DECISIONS 66) |
| filter-events.ts | the filter boxes of the Gifts page and of the Needs attention entries |
| gift-benefit-events.ts | the Save and take-back buttons of the "Benefit for this gift" box (DECISIONS 384) |
| mapping-events.ts | hands the events inside the Other sources page to its controller (DECISIONS 93) |
| mark-attention.ts | marks a Needs attention entry reviewed, or reopens it, with Undo (DECISIONS 404) |
| next.ts | the marker a click helper returns when it did not handle the click, so the next helper is asked |
| page-clicks.ts | the main click listener of the shell: tap to sort, remove a category, mark a needs-attention entry, exclude or restore gifts, the top bar menus, page and... |
| priority.ts | turns Priority on or off for one gift or several, with Undo (DECISIONS 285, 404) |
| project-clicks.ts | the buttons that match CRM names to projects, add levels, types, places and beneficiaries, give IDs, release a place and remove unused outcomes (DECISIONS... |
| salesforce-events.ts | the choosing, ticking, dragging and buttons of the Salesforce files card (DECISIONS 386) |
| setup-clicks.ts | the buttons of the setup pages: workflows (add, standard ones, suggest, copy, merge, remove, apply), categories, and the two demo buttons that make the... |
| undoable.ts | makes one change and, when it worked, offers Undo on the "done" message (DECISIONS 404) |
<!-- files:end -->

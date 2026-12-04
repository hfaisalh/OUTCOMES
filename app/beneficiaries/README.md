# app/beneficiaries

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| beneficiaries-page.ts | draws the Outcomes list page, once called Beneficiaries (DECISIONS 76, 163) |
| beneficiary-data-events.ts | the two buttons of "Download or erase their data" in the beneficiary window: downloading everything held about one beneficiary as a file, and erasing them... |
| beneficiary-window.ts | the pop-up window that adds or changes one beneficiary on the staff Beneficiaries page (DECISIONS 163): opening it (from a row or from New person or New... |
| household-picker.ts | the way persons are put into a household in the beneficiary window (DECISIONS 242) |
| outcome-records-page.ts | draws the Outcomes list (DECISIONS 197), one line for each outcome a gift has created (OUT-0001): what was funded, the type, project, who delivers it, who... |
| outcome-rows.ts | works out the outcomes of an organisation (OUT-0001 and so on) from its allocations and gifts, with the names a screen needs beside them (benefit, type,... |
| outcome-window.ts | an outcome's own window (DECISIONS 498): what it is (benefit, type, project, who delivers it, where), how far it is funded, every gift that funds it with a... |
| register-form.ts | the window that adds or changes one beneficiary (DECISIONS 163) |
| register-page.ts | draws the Beneficiaries page, the register of people and households that receive what gifts deliver (DECISIONS 163), as the month by month view of the... |
| remove-block.ts | the "Remove this record" block shared by the staff's beneficiary window and the partner's beneficiary form (DECISIONS 508): why it is being removed, a note,... |
| removed-card.ts | the "Removed records" card at the foot of the Beneficiaries page (DECISIONS 508): the records taken out of the lists and kept |
| removed-events.ts | the buttons of the "Removed records" card (DECISIONS 508): asking for the reason, opening a kept record (the server writes who and why on it and gives the... |
<!-- files:end -->

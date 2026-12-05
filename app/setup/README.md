# app/setup

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| attention-page.ts | draws Needs attention (Module 4): everything that needs a person, in one list |
| audit-page.ts | draws the Audit page: what each import found compared with what was saved (DECISIONS 21, 43) |
| backups-card.ts | the Backups card on the Organisation page (DECISIONS 470): when the organisation was last backed up, the backups kept, and a Back up now button |
| benefits-events.ts | the one button of the Benefits page that is not a field: Accept the suggested types (DECISIONS 456) |
| benefits-page.ts | the Benefits page (DECISIONS 143), in Settings beside Workflows |
| categories-page.ts | draws the Categories page: the items to sort and the categories they go into (DECISIONS 59) |
| crm-connection-card.ts | the card where an organisation's direct CRM connection is set and tried (DECISIONS 467, 468): the address, the two keys, a Test button and what the test found |
| data-page.ts | the Data area (DECISIONS 92) |
| doc-store-card.ts | the Document store page in Data (DECISIONS 520, moved from the Organisation page by DECISIONS 523): which kind of store, the shared drive and master folder... |
| doc-store-events.ts | the two buttons of the Document store card (DECISIONS 520): Save the settings, and Test the connection |
| donor-finder-section.ts | the "Find the same donors" part of the Salesforce card: choose the CRM files, see how many were found and send them to Needs attention (DECISIONS 403) |
| mapping-controller.ts | runs the Other sources page inside the OUTCOMES shell (DECISIONS 93) |
| mapping-page.ts | the page for Other sources (DECISIONS 93), in the look of the rest of OUTCOMES |
| organisation-page.ts | draws the Organisation page as tabs, one section at a time (DECISIONS 522), in the order a person needs them (DECISIONS 456): the organisation's own profile... |
| profile-card.ts | the Profile card at the top of the Organisation page (DECISIONS 452): the organisation's own details, in three short groups (who you are, where you work,... |
| profile-events.ts | what happens on the Profile card of the Organisation page (DECISIONS 452): choosing or removing the logo, and Save |
| reps-card.ts | the Reps card on the Organisation page (DECISIONS 504): each rep the gifts name, how many gifts they brought in, and their standing |
| rules-page.ts | draws the Rules page (DECISIONS 283, 325): the rules OUTCOMES follows from a gift's payment to its report, in the order a gift travels, in plain English... |
| rules-settings.ts | the controls that sit beside each group of rules on the Rules page (DECISIONS 283, 325) |
| rules-steps.ts | the "Order of steps" control on the Automation rules page (DECISIONS 293): the steps a gift tries when it looks for a place, as a list that can be dragged... |
| salesforce-card.ts | the "Salesforce files" card of the Upload files page (DECISIONS 386): choose the files, check them, see what will load and why the rest will not, set what... |
| salesforce-diagnostics.ts | the lines an upload did not load, as tabs by reason (DECISIONS 465) |
| same-donor-card.ts | the "Is this the same donor?" card of Needs attention, and the answered list with its Undo (DECISIONS 403) |
| workflow-events.ts | what happens when a person changes something on the Benefits page and the Workflows page (DECISIONS 103, 107, 130, 131, 137 to 146): outcome types and their... |
| workflow-flow-panel.ts | the parts of the Workflows page that sit around the flow chart (DECISIONS 347): the two switches that show or hide the rules and the needs, the key that... |
| workflow-flowchart.ts | draws the flow chart of one workflow (DECISIONS 136 to 140, 347) as an inline SVG |
| workflows-page.ts | the Workflows page (DECISIONS 130) |
<!-- files:end -->

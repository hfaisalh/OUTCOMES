# app/session

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| backups.ts | the state of the Backups card and its one action, Back up now (DECISIONS 470) |
| boot.ts | what happens once, when the page opens: the demo feed is read, the address is tidied, and the session is checked, so the person lands on the sign-in, the... |
| crm-connection.ts | the state of the CRM connection card and its actions: save the connection, try it, read everything again, and read the catalogue (DECISIONS 467, 468, 476, 481) |
| donor-finder.ts | the state of "find the same donors" on the upload screen and what it does: read the CRM files, match them to the Salesforce files already read, and send the... |
| keep-alive.ts | counts a person's clicks and typing as activity (DECISIONS 413) |
| lists.ts | the Gifts list and the lists of Needs attention: which keys are shown now (for "tick all") and drawing every list again without touching the filter boxes |
| live.ts | the shell's link to the data: which features and permissions apply, the demo feed, loading everything from the server (live mode), saving the setup, signing... |
| load-files.ts | loading the CSV files chosen on the data page: read each file in the browser, match the items, then send the lines to the server (signed in) or make work... |
| org-chooser.ts | asks a person who belongs to several organisations where they want to work, straight after they sign in (DECISIONS 473, 483), as Facebook asks which page... |
| salesforce.ts | the state of the Salesforce upload and what it does: read the chosen files, work out the preview, load it, or take it out again (DECISIONS 386) |
| view.ts | builds the View: the one object every page is drawn from, made of the shell state, the flagged items and the permissions of the person |
<!-- files:end -->

# app

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| accounts-card.ts | the "Sign-in accounts" card on the Settings page (DECISIONS 250): the test accounts, how to remove one, and a form to add one (email, name, what it signs in... |
| demo-data.ts | the invented data behind the demo screens: the sample CRM feed, a short list of categories, and three example CRM roles |
| main.ts | the entry of the OUTCOMES shell |
| menu.ts | the list of menu items in the OUTCOMES shell, and which of them a signed-in person may see |
| org-menu.ts | the "Organisation" part of the user menu for a platform administrator (DECISIONS 333): one button for each organisation, the one you are in marked, so you... |
| shell.ts | the few calls the shell (app/main.ts) offers to the feature files that react to buttons on their own screens (DECISIONS 298): draw the page again, send a... |
| signin-page.ts | the screen shown before anything else when nobody is signed in (DECISIONS 91, 250), in two halves since DECISIONS 524: what OUTCOMES is (a headline, three... |
| state.ts | the one state of the staff screens (DECISIONS 298): everything the shell draws from, in one object, with the few helpers that read the page from the address... |
| view-as-menu.ts | the "Look at the app as" part of the staff user menu (DECISIONS 255): one button for each partner, so a person testing can see the partner's own screen in... |
<!-- files:end -->

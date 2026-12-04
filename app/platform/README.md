# app/platform

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| links-events.ts | what happens on the Links tab of the platform console (DECISIONS 436, 437): load the links, remove one, and switch whether the funding organisation sees the... |
| links-page.ts | the Links tab of the platform console (DECISIONS 436, a monitor since DECISIONS 437): every super partner link between organisations, who made it and when,... |
| links-ui.ts | holds the screen state of the Links tab of the platform console (DECISIONS 436): the links and organisations as the server last sent them, the organisation... |
| org-window-session.ts | draws the window of one organisation (DECISIONS 511) outside the platform console's page, so it eases in once and a redraw after a save does not lose it;... |
| org-window.ts | the window of one organisation on the platform console (DECISIONS 511), in four tabs: Details (its figures, name, kind, and making a Stage live), People... |
| platform-dashboard.ts | the figures of the platform console's Organisations tab (DECISIONS 423, one table since DECISIONS 441): the totals across every organisation as short tiles,... |
| platform-events.ts | what happens when a platform administrator uses the platform console (DECISIONS 336): load the organisations, switch a feature for one, make a new... |
| platform-page.ts | the platform console (DECISIONS 336, 337), in four tabs (Organisations, Privileges from DECISIONS 428, Links from DECISIONS 436, and Activity from DECISIONS... |
| privileges-events.ts | what happens on the roles screen (DECISIONS 428, 430), in the platform console's Privileges tab and in the Roles tab of Users: load what was changed, choose... |
| privileges-page.ts | the roles screen (DECISIONS 428, 430), shown as the Privileges tab of the platform console (the standard roles of every organisation) and as the Roles tab... |
| privileges-ui.ts | the screen state of the roles screen (DECISIONS 428, 430), used in two places: the Privileges tab of the platform console (the standard roles) and the Roles... |
<!-- files:end -->

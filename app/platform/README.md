# app/platform

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| platform-dashboard.ts | the OUTCOMES administrator's dashboard (DECISIONS 423), at the top of the platform console: the totals across every organisation (gifts, how many are... |
| platform-events.ts | what happens when a platform administrator uses the platform console (DECISIONS 336): load the organisations, switch a feature for one, make a new... |
| platform-page.ts | the platform console (DECISIONS 336, 337), in three tabs (Organisations, Privileges from DECISIONS 428, and Activity from DECISIONS 429), opened from the... |
| privileges-events.ts | what happens on the Privileges tab of the platform console (DECISIONS 428): load what was changed, choose an account type, open a role, switch a privilege... |
| privileges-page.ts | the Privileges tab of the platform console (DECISIONS 428) |
| privileges-ui.ts | the screen state of the Privileges tab of the platform console (DECISIONS 428): the roles whose privileges were changed (as the server last sent them), the... |
<!-- files:end -->

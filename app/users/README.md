# app/users

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| access-panel.ts | the Access panel of one person on the Users page (DECISIONS 431): what their role gives, a choice for this person, and the result with where it comes from:... |
| invite.ts | the invitation an administrator sends to a person they have just added (DECISIONS 370), because OUTCOMES does not email a new account itself |
| password-screen.ts | the screen where a person chooses their own password (DECISIONS 338): forced after an administrator gave them a temporary one, or opened from the account... |
| users-events.ts | what happens on the Users page and the password screen (DECISIONS 338): add a person, change a role or partner, switch an account off or on, set a temporary... |
| users-page.ts | the Users page (DECISIONS 338, laid out by type in DECISIONS 421) |
<!-- files:end -->

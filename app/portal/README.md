# app/portal

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| partner-agreement-session.ts | what happens when a partner approves or declines an agreement (DECISIONS 343): approving in one press, and declining with a reason that is kept and sent to MWF |
| partner-agreements.ts | the "Your agreements" card on the partner's own screen (DECISIONS 343): the agreements MWF has sent, newest first, each with its dates, status and the rate... |
| partner-batches.ts | the partner's list of batches (DECISIONS 254, 256) |
| partner-beneficiaries.ts | the partner's list of its own beneficiaries (DECISIONS 260): each with where it stands (enrolled, on the waiting list, or what it still needs to be... |
| partner-cost-session.ts | what happens when a partner records, changes or removes a cost (DECISIONS 280): opening the form, saving it, removing a cost after a confirm, and keeping... |
| partner-costs.ts | the partner's "Your costs" card and the pop-up form to record one (DECISIONS 280) |
| partner-csv-session.ts | what happens in the partner's CSV window (DECISIONS 271, 272): opening and closing it, downloading the template, reading the chosen file in the browser (it... |
| partner-csv.ts | the pop-up window where a partner adds many beneficiaries from a CSV file (DECISIONS 271, 272): how it works in three short steps, the template, the file,... |
| partner-dashboard.ts | the partner's dashboard at the top of its home screen (DECISIONS 327): what it has to answer and deliver, what is late or sent back, its quality, and its... |
| partner-entry-form.ts | the pop-up window (a dialog) a partner uses to add a beneficiary or complete one it gave (DECISIONS 260): who they are, their family, and where they are and... |
| partner-gift-details.ts | the "Gift details" panel under a gift in the partner's batch (DECISIONS 259): everything a partner may know to decide whether to accept it, in plain words... |
| partner-history-card.ts | draws the History a partner sees on its own gift and its own beneficiary (DECISIONS 354): a list of what happened, newest first, in plain words, with the... |
| partner-history-load.ts | asks the server for the History of one of a partner's own gifts or beneficiaries (DECISIONS 354) when its tab is first shown, keeps the answer, and draws... |
| partner-history-tab.ts | puts a History tab beside the details a partner already sees (DECISIONS 354): on a gift's details panel (Details and History) and in the window of a... |
| partner-home.ts | the partner's own screen (DECISIONS 249, 250, 251) |
| partner-inbox.ts | the partner's inbox (DECISIONS 326): a bell in the top bar that shows how many messages are unread, and the panel of messages it opens |
| partner-outcomes.ts | the journey strip of the partner's screen ("How outcomes work", DECISIONS 251) and the small pieces the batch list shares with it: the screen state type,... |
| partner-people-session.ts | the buttons of the "Your people" card on a partner's screen (DECISIONS 421): its administrator adds people, changes a role, pauses or resumes, sets a... |
| partner-prices-session.ts | sends a partner's answer to a price request (DECISIONS 414): its price, or Decline |
| partner-prices.ts | the "Price requests" card on the partner's own screen (DECISIONS 414): the lines MWF asked this partner to price, each with how many, how long and the... |
| partner-profile-session.ts | what happens when a partner changes its profile (DECISIONS 281): Change opens the form from the current profile, Save sends it, a refusal keeps what was... |
| partner-profile.ts | the partner's "Your profile" card and the pop-up form to change its own part of it (DECISIONS 281) |
| partner-remove-session.ts | what happens when a partner removes a beneficiary it entered (DECISIONS 508): reading the reason, asking "are you sure", sending the request, and saying a... |
| partner-session.ts | what happens when a partner presses Accept, Refuse, Send or Cancel on its own screen (DECISIONS 254): it sends the answer to the server, shows the server's... |
| partner-state.ts | the one small state of the partner's screen (DECISIONS 254, 260, 271): which batches and gift details are open, the refusal and beneficiary forms, the CSV... |
<!-- files:end -->

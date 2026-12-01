# app/timeline

The History of a gift, a beneficiary and an outcome (DECISIONS 353). The rules that build the timeline are in `modules/24-timeline`; these files draw it, ask the server for the change log once, and handle the stage filter and the links to open what an event is about. A gift and a beneficiary show their History inside their own windows; an outcome has its own History window, opened from the Outcomes page.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| message-preview.ts | the "View the message" part of a message event in a gift's History (DECISIONS 399): the email as the donor would see it, folded away until asked for |
| timeline-card.ts | draws the History of a gift, a beneficiary or an outcome (DECISIONS 353): a list of what happened, newest first, each with its day, who, the stage it... |
| timeline-events.ts | what happens when a person uses a history (DECISIONS 353): picking a stage to show, opening the beneficiary, outcome, partner or gift an event is about, and... |
| timeline-load.ts | asks the server for the logged changes of the thing a history is about (DECISIONS 353), once, when its history is first shown, and draws again when they arrive |
| timeline-state.ts | gathers what the timeline is built from out of the screen's View (DECISIONS 353): the records, the outbox, the names of partners, projects and benefits, the... |
| timeline-ui.ts | what the history screens keep while a person looks (DECISIONS 353): which stage is being filtered on, the change summaries the server gave for each thing... |
| timeline-window.ts | the History window for one outcome (DECISIONS 353): a pop-up with the outcome's timeline, opened from the History button on a row of the Outcomes page or... |
<!-- files:end -->

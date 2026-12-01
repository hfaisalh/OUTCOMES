# app/communications

The Communications page (DECISIONS 352): the messages OUTCOMES asks a mailing system to send to donors, with the tiles, the list, the open message and its sandboxed preview, the download (Fields only or Ready to send, CSV or JSON), marking sent or failed, the results upload and the page addresses. OUTCOMES sends nothing itself yet. It is behind the switch Communications outbox. The rules are in `modules/23-outbox`; this folder only draws and asks.

Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| communications-demo.ts | an outbox request in the demo (not signed in): the same pure function the server runs (modules/23-outbox/request.ts), applied to the shell state in the browser |
| communications-detail.ts | the panel under the list for the message that is open (DECISIONS 352): who it is for, when it is due, which template and version, the subject, what a person... |
| communications-download.ts | hands a file made by the outbox to the browser to save (DECISIONS 352) |
| communications-email.ts | draws the "Email sending" card of the Communications page (DECISIONS 357): the organisation's mail server, where the password lives on the host, whether... |
| communications-events.ts | what happens on the Communications page (DECISIONS 352): look at one status, choose messages, open one, build what is due, download a file, mark messages... |
| communications-page.ts | draws the Communications page (DECISIONS 352): the messages OUTCOMES asks a mailing system to send to donors, with how many are created, exported, sent or... |
| communications-reply.ts | puts the answer to one outbox request into the screen state (DECISIONS 352): the new outbox, the note to show, what could not be made, the IDs a results... |
| communications-senders-events.ts | what happens on the "Who messages come from" card (DECISIONS 356): typing in a row, adding and removing a sender or a rule, and saving the whole list |
| communications-senders.ts | draws the "Who messages come from" card of the Communications page (DECISIONS 356): the registered sender addresses, the rules that say which sender,... |
| communications-toolbar.ts | the buttons above the list of messages (DECISIONS 352): build what is due, download as a file (Fields only or Ready to send, CSV or JSON), mark the chosen... |
| communications-ui.ts | what the Communications page keeps on screen while a person works (DECISIONS 352): which messages are chosen, which one is open, the status being looked at,... |
| communications-waiting.ts | the line on Home that tells a person how many messages are waiting to be sent (DECISIONS 353), with a button to the Communications tab in Settings |
<!-- files:end -->

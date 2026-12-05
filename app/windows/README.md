# app/windows

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| cluster-events.ts | the Clusters tab of the project window (DECISIONS 158, 161, 162): each button or field is one request on the project's clusters, applied on the server when... |
| cnf-window.ts | the Confirmation window of one batch, drawn outside the page |
| gift-dock.ts | the rule for where a gift opens (DECISIONS 495): as a side panel beside the list, or as a pop-up over the page |
| gift-window.ts | the gift details window (DECISIONS 78): a pop-up outside the redrawn page, drawn again from the new state after every change, and closed by itself when the... |
| history-window.ts | the allocation history window (DECISIONS 186): a pop-up for one gift or one place, outside the page that is redrawn |
| outcome-window-events.ts | opens, draws and closes an outcome's own window (DECISIONS 498) |
| partner-window-events.ts | the events of the partner window and of the forms that offer places and parents: open and close, tabs, benefits line by line, contacts and documents, extra... |
| partner-window-view.ts | the partner window (DECISIONS 69, 70): drawn from the current state outside the page that is redrawn, so nothing typed in the profile is lost when the page... |
| project-diary-events.ts | the buttons of the Diary tab of the project window (DECISIONS 530): add an update, end a wait, remove an update |
| project-distribution-events.ts | the buttons of the Distributions tab of the project window (DECISIONS 532): record an event, remove one |
| project-file-events.ts | the Attach a file button of the Diary and Distributions tabs of the project window (DECISIONS 533): choose a file, file it in the project's own folder of... |
| project-form-events.ts | the small behaviours of the project window's Benefits and Partners sections (DECISIONS 487): find a benefit by typing, count the ticked ones, and drag a... |
| project-report-events.ts | the controls of the Reports tab of the project window (DECISIONS 532): choose the report and the month, copy it as text, print it, and save the actual cost... |
| project-window.ts | the project form (DECISIONS 76): a pop-up like the partner window, outside the page that is redrawn |
<!-- files:end -->

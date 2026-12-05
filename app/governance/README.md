# app/governance

The screens of Governance (DECISIONS 515): the standing profile and its assessment, the protocol, the due diligence library, board mandates and calls for proposal. Every rule is in `modules/36-governance`; these files only draw and send.

Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| assessment-html.ts | draws the governance assessment (DECISIONS 515): the result (score, tier, each pillar as a bar, and what to improve by urgency) and the questions of the... |
| form-html.ts | draws any Governance form from its template (DECISIONS 515): fields by their kind, lists as small tables with a row to add, and the "held" items (a document... |
| governance-events.ts | what happens when a person uses the Governance pages and windows (DECISIONS 515): saving a form, answering an assessment question, opening and closing a... |
| governance-state.ts | the screen state of the Governance pages (DECISIONS 515): the note or refusal to show, which window is open (a due diligence file, a mandate or a call), and... |
| governance-ui.ts | takes the server's answer about Governance into the screen state (DECISIONS 515), and runs the same rules in the browser for the demo |
| governance-window-session.ts | draws the open Governance window (a due diligence file, a mandate or a call, DECISIONS 515) outside the page, so it eases in once and a redraw after a save... |
| governance-windows.ts | the three windows of Governance (DECISIONS 515): a due diligence file (received, screening, assessment, decision), a board mandate (its sections and its... |
| lists-page.ts | the three list pages of Governance (DECISIONS 515): the due diligence library (every partner and funder with the standing of its file, and files on other... |
| mou-window.ts | the window of one memorandum of understanding (DECISIONS 516, 517): its parties and term, its clauses, its signatures, and the MoU drawn as a document from... |
| mous-page.ts | the MoUs page of Governance (DECISIONS 516, 517): every partner and funder with where its memorandum of understanding stands (none, in progress, in force,... |
| profile-page.ts | the Profile and Protocol pages of Governance (DECISIONS 515) |
| relations-page.ts | the Relationships page of Governance (DECISIONS 516, 519): every partner and funder on one line, with where it stands on the ladder (MoU, due diligence,... |
<!-- files:end -->

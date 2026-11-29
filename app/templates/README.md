# app/templates

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| templates-demo.ts | a template request in the demo (not signed in): the same pure rules the server runs, applied to the shell state in the browser |
| templates-editor.ts | the form for one template (DECISIONS 350): its name, what it is for, the subject, the pasted HTML, the fields and conditions that can be dropped in, and the... |
| templates-events.ts | what happens on the Templates page (DECISIONS 350): open or start a template, type in the form, drop a field in at the cursor, change the preview's width,... |
| templates-frame.ts | works out how tall the preview frame should be for an email (DECISIONS 351), so the whole email shows without scrolling inside the frame |
| templates-list.ts | the list of the organisation's templates on the Templates page (DECISIONS 350), with the buttons to make a new one and to load the full set of starters... |
| templates-page.ts | the Templates page under Settings (DECISIONS 350): the templates for the emails a donor receives, a form to paste the HTML of one and drop fields into it,... |
| templates-preview.ts | draws the preview of a template (DECISIONS 350): the email merged with an invented sample gift in a sandboxed frame, or its plain-text version, with the... |
| templates-reply.ts | puts the answer to one template request into the screen state (DECISIONS 350): the new list of templates, which template is open after a save, a remove or a... |
| templates-ui.ts | what the Templates page keeps on screen while a person works (DECISIONS 350): which template is open, the words being typed (not saved yet), the preview's... |
| workflow-template-row.ts | the "Template" row on the Report and Feedback panels of a workflow (DECISIONS 351) |
<!-- files:end -->

# 22 Templates

**Purpose:** the templates for the emails a donor receives (DECISIONS 350, 351): four reports, three notes about payments and renewal, and two for the end. A library of nine starters is ready to load, and each workflow finds its own template by itself. A template is made once for the organisation and any workflow can use it later.

**What a template is:** an HTML email (one column about 600 pixels wide, a table layout, inline styles) with a subject, and a plain-text version made from it. The look is designed in any email tool (Mailchimp or another) and the HTML is pasted in. OUTCOMES does not have a drag-and-drop email editor.

**What OUTCOMES adds:**
- **Fields**, written `{{supporter}}`: the supporter, benefit, amount, project, partner, progress, report link, giving link, the outcome reference, completed on, renew by, grace days, the beneficiary's first name and the details switched on "In the donor report".
- **Conditions**, written `{{#if behind}} ... {{/if}}` or `{{#unless behind}} ... {{/unless}}`: payments are behind, first report, last report, has a photo, shared outcome. There is no other logic.
- **Checks and a preview**: a template that uses an unknown field or leaves a section open is refused in plain words, pasted HTML is cleaned, and the preview merges an invented sample gift in.

**Inputs:** the pasted HTML and subject (`tpl-save`), and the beneficiary details switched on for the report (from the outcome types and the kinds of benefit).

**Outputs:** the saved `Templates` (id, name, kind, subject, cleaned HTML, version, who and when), the merged HTML of a gift, its plain-text version, and the list of messages (errors refuse a save, warnings do not).

**Decisions:**
- Rules and flows (when it is sent, to whom, from which address) stay on the workflow and in the sending rules. A template holds look, words, fields and conditional sections only.
- The catalogue never holds a donor's contact details, an ID number, a surname, a place or any sensitive child detail. A beneficiary detail is offered only if its name is safe.
- Pasted HTML is cleaned: no scripts, frames, forms or event handlers, links only to http, https or mailto, images only from https, and at most 200 KB. What is stored is the cleaned HTML.
- Values are escaped when merged, so a name can never become markup.
- The feature is off until an organisation switches on "Report templates". Nothing is sent in this step.

**Not built yet (see DECISIONS 350 for the order):** the outbox of instructions and its file download, the hosted report page with the emailed code, registered senders and the sending rules, and sending from OUTCOMES.

**How to test:** `npx vitest run modules/22-templates`. The tests use an invented sample gift only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| choice.ts | the template choices a workflow may hold (DECISIONS 351): one for its report, one for its reminder about payments and one for its feedback request |
| defaults.ts | picks the starter template a workflow gets when it has made no choice of its own (DECISIONS 351), from what the workflow is |
| fields.ts | the catalogue of what a donor report or feedback template may say (DECISIONS 350): the fields it can merge in, such as {{supporter}} and {{benefit}}, and... |
| parse.ts | reads the words of a template (DECISIONS 350) into a small tree and reports what is wrong with it |
| plain-text.ts | makes the plain-text version of a finished HTML email (DECISIONS 350), for mail programs that do not show HTML and for the preview's text view |
| render.ts | merges one gift into a template (DECISIONS 350): each {{field}} becomes its value, and each section is kept or dropped by its condition |
| report-fields.ts | finds the beneficiary details an organisation has switched on "In the donor report", from its outcome types and its kinds of benefit, so a template may... |
| resolve.ts | works out which template each slot of a workflow uses (DECISIONS 351), and which workflows use each template |
| sanitise.ts | cleans the HTML a person pastes into a template (DECISIONS 350), so it is safe to preview and to email |
| templates.ts | the templates an organisation has (DECISIONS 350) and the requests that change them: save (add or change), remove, load the full set of starters, and reset... |
| validate.ts | checks a template before it is saved (DECISIONS 350) and gives back the clean HTML to keep |
<!-- files:end -->

# modules/00-platform/outcomes

Where things are in this folder. Each file's own header says what it does, who calls it and what it depends on.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| agreements.ts | MWF's side of the agreements library (agr-*) |
| allocation.ts | Allocation (alc-*), the order a gift looks for a place in, and the Priority mark on a gift |
| assignment.ts | Assignment (asg-*): the same pure rule the demo uses, stamped with the agreement in force |
| automation.ts | The automatic work and feature switches: feature-set, auto-rule, auto-note, auto-sweep and auto-run |
| beneficiaries.ts | The Beneficiary register and enrolments: ben-*, enr-*, erasing one beneficiary and giving a typed area a checked place |
| completions.ts | keeps the actual cost of a project for its completion report (pcr-save, DECISIONS 532) |
| confirmation.ts | Confirmation (cnf-*): a person answers for the partner |
| context.ts | everything an outcomes action is given: the request, who is signed in, the saved configuration, the shared state (S) and the helpers every action uses... |
| continuation.ts | a person's answer to "is this the same sponsorship?" (DECISIONS 383, 398): plan-continuation, and plan-continuation-many for Yes to a listed group |
| diary.ts | the updates diary of a project (dry-*, DECISIONS 530): add a dated update, end a wait, remove an update |
| distributions.ts | the distribution record of a project (dst-*, DECISIONS 532): record an event, remove one |
| doc-store.ts | the server side of the document store's settings (DECISIONS 520) |
| doc-upload.ts | takes one uploaded document or policy of the organisation's own profile and files it in the document store (DECISIONS 521) |
| donor-match.ts | saves the possible same donors found on the upload screen, and a person's answers: donor-matches-save and donor-answer (DECISIONS 403) |
| evidence.ts | marks one thing of a project's evidence checklist as in, owed or not needed (evd-set, DECISIONS 534) |
| gift-benefit.ts | gives one gift a benefit by hand, or takes it back (DECISIONS 384): gift-benefit |
| governance.ts | the server side of Governance (gov-*, DECISIONS 515): the standing profile and its assessment, the protocol, the due diligence library, board mandates and... |
| history.ts | the server's read of the change log for the timeline (DECISIONS 353): GET /api/outcomes?history=["key", ...] |
| items.ts | The settings of one item: its icon, kind of benefit, units per beneficiary, timeline, and the features of a kind of benefit |
| outbox-send.ts | the server side of sending email from OUTCOMES (DECISIONS 357): save the mail server settings, send a test email, and send the queued messages... |
| outbox.ts | the server side of the communications outbox (obx-*): build the instructions that are due, download them as a file, mark some sent or failed, apply a... |
| profile.ts | Saving the organisation's own profile (DECISIONS 452) |
| progress.ts | Progress after allocation (prg-*) |
| project-file.ts | files one piece of evidence (a photo, a bill, a scan) in a project's own folder of the document store, and gives back its link to put on an update or a... |
| projects.ts | Projects (DECISIONS 65): the structure each project defines, and the beneficiaries in it |
| proposals.ts | MWF's side of Proposals (prp-*, DECISIONS 414): funders and catalogues, proposals, amendments, payment terms, payments, price requests and close-out |
| records.ts | Outcomes and the commitments allocated to them (the older outcomes list): add, active, remove, auto, move, allocate-in-*, legacy, approve-release and release |
| release.ts | A manager's decision on a release after missed payments (rel-approve, rel-wait) |
| run-automation.ts | runs the automatic work as a whole (DECISIONS 326): the sweep, Assign and Allocate, each only if its setting is on, then notes what was done |
| salesforce.ts | takes uploaded Salesforce gifts out again (DECISIONS 386): sf-remove |
| sample-gifts.ts | gives a sandbox its invented gifts before the sample setup is built from them (DECISIONS 374), so nobody has to upload files: it adds the standard workflows... |
| sample.ts | The sample setup and the sample scenario: invented data loaded and removed as one, for test organisations, including the funder scenarios of Proposals... |
| settings.ts | Organisation settings: whether an outcome needs a reference, the renewal days, the grace days and the payment reading numbers |
| source-orders.ts | Sources and Source orders (so-*, DECISIONS 531): the list of Sources, raising and changing an order, approving it, and copying it for the next month |
| state.ts | the records one outcomes request reads and may change, kept together in one object (S), the answer every request sends back (the whole picture), and the... |
| table.ts | the list of outcomes actions |
| templates.ts | the server side of the report and feedback templates (tpl-*): save, remove, add the starters and reset one (DECISIONS 350) |
| testing.ts | saving a mark on the testing checklist (DECISIONS 510) |
| types.ts | Outcome types (ot-*) and the starter types linked to the workflows that exist |
<!-- files:end -->

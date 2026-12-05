# 23 Outbox

**Purpose:** the instructions OUTCOMES gives a mailing system to send to donors (DECISIONS 352): a progress report, a payment reminder, a released notice, a renewal invitation, a feedback request and an invitation to continue. **OUTCOMES sends nothing itself yet.** In CRM mode the CRM's donor comms sends them; any other organisation downloads a file and loads it into its own mailing tool.

**What an instruction is:** one message: the kind, the template and its subject, the day it is due, the CRM donor ID and display name, the gift, an unguessable report link, the value of every catalogue field as it was when built, the conditions that were true, and a status (queued, exported, sent, failed). The email is always empty: an organisation that will not share contacts matches the donor ID on its own side.

**Inputs:** the records the pages already use (work orders, assignments, allocations, Progress, workflows, the beneficiary register, the behind days), the template library and the settings (where the report page and giving page live, the name to sign with). A person's requests: build, download, mark sent or failed, upload results, remove a queued one, set the addresses.

**Outputs:** the outbox with its instructions; a CSV or JSON file (Fields only, or Ready to send with the finished HTML and plain text); the statuses after a results file; the gifts whose Report step should be recorded once a report is sent.

**Decisions:**
- What is due comes only from the existing rules: the report cycle, the grace days, releases, the renewal days, completion and feedback. This module decides nothing new about the work.
- An ID is made from the kind, the gift and the round or day, so building twice never makes a second one, and a status is never overwritten by building again.
- Past events are told only within 30 days, so switching the feature on never sends old news.
- A template that is not there is reported with what to do, never made up.
- A download marks queued rows exported and is logged by count. A cell that a spreadsheet could run as a formula gets a leading apostrophe.
- A sent report records the Report step in Progress once. A feedback request does not record the Feedback step, which means feedback was received.
- Kept in the saved setup, capped at 5000 (sent ones older than 12 months go first). Off until the switch Communications outbox is on. Partners never see it.

**Not built yet (DECISIONS 350, 352):** the hosted report page with the emailed code, registered senders and the sending rules, and sending from OUTCOMES. The beneficiary details switched on "In the donor report" are not filled in the values yet (a template that uses one gets it empty).

**How to test:** `npx vitest run modules/23-outbox`. The tests use an invented organisation (`fixture.ts`) only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| approval.ts | the approval of messages before they leave OUTCOMES (DECISIONS 514) |
| build.ts | finds what the engine says is due to tell a donor (DECISIONS 352) and makes one instruction for each: a progress report when a gift's next step is its... |
| every-gift.ts | the payment reminders that the assigned gifts' rules miss (DECISIONS 394, 399): a gift with no partner yet, and a gift paid by the month whose workflow is... |
| facts.ts | gathers what the outbox needs to know about each assigned gift (DECISIONS 352): who the donor is, what the gift pays for, where it stands in Progress,... |
| file.ts | turns instructions into the file an organisation loads into its own mailing tool (DECISIONS 352): a CSV (UTF-8 with a byte order mark, so Excel reads it) or... |
| fixture.ts | an invented organisation for the outbox tests (DECISIONS 352): two gifts, a sponsorship that is monthly and a water pump paid once, with their donors,... |
| outbox.ts | the instructions an organisation has (DECISIONS 352) and the requests that change them: add what was built (never twice), mark some as sent or failed,... |
| progress-link.ts | decides which gifts' Report step should be recorded in Progress once a progress report is marked sent (DECISIONS 352), so nobody types it twice |
| record-reports.ts | takes the Report step out for the gifts whose progress report was just marked sent (DECISIONS 352), through the existing Progress request, so Progress keeps... |
| request.ts | applies one request of the Communications page to the outbox (DECISIONS 352): build what is due, download a file, mark messages sent or failed, apply a... |
| results.ts | reads the results file an organisation brings back from its mailing tool (DECISIONS 352): a CSV with instruction_id, status (sent or failed), and optionally... |
| token.ts | makes the unguessable token that goes into a report link (DECISIONS 352): 24 random bytes written as 32 characters of URL-safe text, so a link cannot be... |
| types.ts | the shapes of the communications outbox (DECISIONS 352): one instruction is one message OUTCOMES asks a mailing system to send to a donor |
| values.ts | works out the words of one message (DECISIONS 352): the value of every field of the template catalogue for one gift, and which conditions are true (payments... |
| waiting.ts | how many messages in the outbox are waiting for a person to send them (DECISIONS 353): queued, and due today or earlier |
<!-- files:end -->

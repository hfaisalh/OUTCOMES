# 24 Timeline

**Purpose:** answer "what happened?" (DECISIONS 353). One timeline for a gift, one for a beneficiary and one for an outcome, in plain words and in order, so that when a donor, a partner or a beneficiary asks, staff can track and trace it, communications included.

**Inputs:** the records of the journey (assignments, the partner's answers, allocations, progress steps, enrolments, the register), the outbox, and the change summaries the server gives for the keys of the thing being looked at.

**Outputs:** a list of events, newest first, each with when, who, which stage, what happened in words, a short status, and what to open; and a few plain lines about what the timeline cannot show.

**Decisions:**
- A timeline is built, never stored. It uses the dates the records hold, so older gifts have one too, and the change log for who made a step and for what was taken back.
- It never invents: no record and no log entry means no event. With no log (the demo) it says so.
- A step in a record and in the log is one event. A record removed and added again in one save is an update, not a removal.
- Staff see everything. A beneficiary or outcome timeline says a report went to "the sponsor" with its status, never the donor's name or contact, the report link or the words of the message. A partner sees only its own work: assignment, its answer, allocation, delivery phases, review and a rejection with its reason.
- Only a short list of named facts leaves the server from the log (`summary.ts`), never a whole record.

**What it cannot show:** a step taken before changes were logged has its day from the record but no name; a work order has no date of its own, so the first payment stands for the gift arriving; from a beneficiary, an allocation that was removed completely can only be found while the gift is still referenced.

**How to test:** `npx vitest run modules/24-timeline`. The tests use an invented organisation (`fixture.ts`).

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| build.ts | puts a timeline together (DECISIONS 353): the events from the records, the change log merged in (who made each step, what was taken back), the messages,... |
| communications.ts | the messages OUTCOMES asked a mailing system to send, as timeline events (DECISIONS 353): which message, its status (created, exported, sent or failed) and... |
| fixture.ts | an invented organisation for the timeline tests (DECISIONS 353): a recurring sponsorship that went through every stage, a water pump funded by one gift, a... |
| log.ts | brings the change log into the timeline (DECISIONS 353) |
| partner.ts | the History a partner sees on its own work order and its own beneficiary (DECISIONS 354) |
| plain.ts | the small plain-English helpers the timeline uses (DECISIONS 353): a day as DD/MM/YY, a word for a step that has no label, and one event made from a few... |
| records.ts | turns the records of the journey into timeline events (DECISIONS 353): assignment, the partner's answer, allocation (and when it ended), the delivery... |
| scopes.ts | works out what belongs to a gift, a beneficiary or an outcome (DECISIONS 353): which gifts are involved, which allocations count, and which change-log... |
| summary.ts | cuts one change-log entry down to the few facts a timeline needs (DECISIONS 353) |
| timeline.ts | the three timelines (DECISIONS 353): what happened to one gift, to one beneficiary, and to one outcome, in order, in plain words |
| types.ts | the shapes of the timeline (DECISIONS 353): one event is one thing that happened to a gift, a beneficiary or an outcome, in plain words, with when, who,... |
<!-- files:end -->

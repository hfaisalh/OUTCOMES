# 26 Senders

**Purpose:** who a donor message comes from (DECISIONS 356): the registered sender addresses of an organisation, and the sending rules that say which sender, reply-to and "to" each kind of message uses.

**Inputs:** the list typed on the Communications page ("Who messages come from"), and a message's kind, benefit and words.

**Outputs:**
- `check.ts`: a clean list of senders and rules, or one sentence saying what to fix.
- `resolve.ts`: for one message, the From (name and address), the Reply-to and the To, and the warnings a download gives.

**Decisions:**
- The first rule that fits a kind and a benefit wins. A message no rule fits has empty From and Reply-to, and the download says so.
- "Confirmed" is the organisation's own tick that an address may send from its tool or CRM. OUTCOMES cannot check it until it sends mail itself (step 5), so it warns and never blocks.
- A rule applies at download, so changing a rule changes messages already queued.
- Nothing typed can add a header or a second recipient: line breaks, brackets, quotes and commas are refused or taken out.
- "To" is the donor's email by default (empty when the organisation does not keep it). An organisation may put its own address there to test.

**Code:** pure functions with no database and no screen (CLAUDE.md rule 4).

**How to test:** `npx vitest run modules/26-senders`. The tests use invented addresses only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| check.ts | reads a list of senders and rules sent by the Communications page and either cleans it or says in words what is wrong (DECISIONS 356) |
| resolve.ts | works out, for one message, who it is from, who it replies to and who it goes to (DECISIONS 356), and lists what a download should warn about |
| types.ts | the shapes of the registered senders and the sending rules (DECISIONS 356) |
<!-- files:end -->

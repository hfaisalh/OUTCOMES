# 27 Email

**Purpose:** sending donor messages by email from OUTCOMES (DECISIONS 357): the organisation's mail settings (Microsoft 365 through Graph, or SMTP), which queued messages can be sent now and why the others cannot, sending them a few at a time, and the email that carries a code for the report page.

**Inputs:** the settings typed on the Communications page, the queued messages with the senders and rules (modules/26-senders), the templates and the kept donor addresses. The password comes from the host, never from here.

**Outputs:**
- `check.ts`: clean settings, or one sentence saying what to fix.
- `plan.ts`: for each queued message an email or a reason; then the result of sending a batch.
- `code-mail.ts`: the code email and the CodeSender the report page uses.

**Decisions:**
- The password is never saved, shown or logged. Only the name of the host setting is saved, and it must start with EMAIL_.
- A message is sent only with a fitting rule, a Confirmed sender, an email address and its password still held. Otherwise it stays queued with the reason.
- At most 15 per press. A result never holds an address.
- `graph.ts` sends through Microsoft 365 (Graph, app-only, DECISIONS 358). The SMTP link and the choice between them are in `modules/00-platform/mailer.ts`; everything here takes a `Mailer`, so tests use a fake.

**Code:** pure apart from the Mailer given in (CLAUDE.md rule 4).

**How to test:** `npx vitest run modules/27-email modules/00-platform/outbox-send-handler`. Invented addresses only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| check.ts | reads the mail server settings typed on the Communications page and either cleans them or says in words what is wrong (DECISIONS 357) |
| code-mail.ts | the email that carries a one-time code to a donor opening a report page, and the CodeSender the report page uses (DECISIONS 355, 357) |
| graph.ts | sends email through Microsoft 365 with Microsoft Graph, app-only (DECISIONS 358) |
| plan.ts | decides, for each queued message, whether it can be emailed now and builds the email, or says in words why not (DECISIONS 357) |
| types.ts | the shapes of sending email from OUTCOMES (DECISIONS 357): the organisation's mail settings (Microsoft 365 or an SMTP server), one message, and the Mailer a... |
<!-- files:end -->

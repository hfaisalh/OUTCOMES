# 25 Report page

**Purpose:** the page a donor opens from the link in a message (DECISIONS 355): the report, kept up to date, behind a code or a password, with a log of who opened it, and the staff tools to switch a link off or make a new one. It also holds the optional donor email an organisation may keep so a code can be emailed.

**Inputs:** an instruction of the outbox (modules/23-outbox) with its token and its access record, the current records of the gift (so the page is never out of date), the template library, and what the donor types (a password or a code).

**Outputs:** the page as HTML (open, asking, locked or "does not work"), the new access record after each try, and for staff the outbox with every secret blanked (`public.ts`).

**Decisions (DECISIONS 355):**
- The link never expires. It is protected: a one-time code emailed to the donor is the default where the organisation keeps the donor's email; a password given in the message is the lower level for the CRM route, where OUTCOMES never holds the email.
- A wrong try is counted on the message itself, so the lock holds however many server instances run. Five wrong tries in fifteen minutes lock the link.
- The report password is the only secret field. It is in the file until the file is downloaded, then only its hash is kept.
- Unknown, revoked and wrongly answered links look and read the same.
- Real email is sent in a later step. The code sender is an interface (`sender.ts`); until an adapter is wired, a code cannot be emailed and the page says so.

**Code:** pure rules in this folder (words, access, codes, donor email, links, public view, the page HTML); the server's handler is `modules/00-platform/report-handler.ts`. Only `modules/00-platform` uses Node's crypto.

**How to test:** `npx vitest run modules/25-report-page modules/00-platform`. The tests use invented donors and addresses only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| access.ts | the rules of who may open a report (DECISIONS 355): the log of tries, the lock after five wrong ones, how many times a report was opened, and a comparison... |
| codes.ts | the one-time code a donor is emailed to open a report (DECISIONS 355): make one, check one |
| donor-email.ts | the rules for the donor's email address, which an organisation may choose to keep (DECISIONS 355, amending 43): read it from the feed, keep one for each... |
| links.ts | what staff can do to a report link (DECISIONS 355): switch one off (revoke), switch off every link for a donor, make a new one (reissue), and forget the... |
| public.ts | the outbox as a staff screen may see it (DECISIONS 355): every secret blanked, and the access log trimmed to the latest tries |
| types.ts | the shapes of the hosted report page (DECISIONS 355): how a report is protected, what is kept about each try to open it, and the one code a donor is emailed |
| words.ts | makes the password that goes in a message with a report link (DECISIONS 355): three short words and four digits, such as maple-river-stone-4827 |
<!-- files:end -->

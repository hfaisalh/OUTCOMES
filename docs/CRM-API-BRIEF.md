# CRM API brief (for the MWF CRM developer)

Please build a read API on the CRM for OUTCOMES, our fulfilment and donor-feedback system. Read it with [CRM-FEED-SPEC.md](CRM-FEED-SPEC.md), which defines every feed column and where we think it comes from in `mwf_crm`.

## What to build

| Part | What | When |
|---|---|---|
| A | The **feed**: one row per transaction line, in the exact shape OUTCOMES already reads | First |
| B | **Report-back**: a small endpoint where OUTCOMES records delivery status | First |
| C | A **general read API** over the other CRM records, so later fields need no new endpoint | Second |
| D | **Sending donor messages**: OUTCOMES says what to send, the CRM sends it with its own mail setup | Third. Please plan it now |

## Rules for all of it

1. HTTPS only. Base address like `https://<crm host>/api/outcomes`, version it if you wish (`/api/outcomes/v1`).
2. `Authorization: Bearer <token>`. A long random token, never in the address. Reply 401 or 403 without it.
3. Separate tokens: one that can only read (A and C), one that can only record report-backs (B), and one that can only ask for messages to be sent (D). Each can be revoked and replaced.
4. The read side uses a database user with **SELECT only**, on views made for this API, not on the base tables.
5. Every field returned is **named in the view**. No `SELECT *`, so a new CRM column is never exposed by accident. Adding a field later means adding it to a view, nothing else.
6. Rate limit the API, and log who called what and when (not the data itself).
7. We host on Vercel, which has no fixed outgoing IP address, so please do not depend on an IP allow list.
8. A sandbox of the API with **invented data**, same shape as live, for us to test against.

## Never return, from any endpoint

- Donor phone numbers, postal addresses, dates of birth, and email addresses (see the one exception in CRM-FEED-SPEC.md, which stays off unless we ask in writing)
- Bank, card or payment account details, gateway tokens or mandates
- Gift Aid declarations
- Passwords, password hashes, API keys, session or login data
- Staff personal details beyond an ID, display name and role
- Free-text internal notes about a donor
- Anything about children or other beneficiaries

## A. The feed

`GET <base>/feed?since=<ISO 8601 time, UTC>&limit=<n>&cursor=<text>`

```json
{ "rows": [ { "line_id": "1001", "transaction_ref": "REF-1001", "status": "paid" } ], "next": "" }
```

- Columns: all those in CRM-FEED-SPEC.md, **plus** the three plan columns below. Values as text, empty text when there is nothing.
- `since` returns every line **changed** after that time: new, edited, refunded, deleted, replaced, or whose recurring plan changed. Without `since`, everything. Never drop a deleted line, return it marked `is_deleted`.
- Paging: at most `limit` rows (default and maximum 1,000), in a stable order. `next` is the cursor for the following page, empty on the last one.
- A page must answer within 10 seconds.

| Extra column | Meaning |
|---|---|
| `plan_status` | The recurring plan's status (active, paused, cancelled, completed). Tell us the exact words you use |
| `plan_next_due` | The plan's next due date, `YYYY-MM-DD` |
| `plan_paid` | How many payments the plan has taken |

### The rep, a feedback switch on one gift, and pledges

These are needed in the feed (part A), and the second also needs a small change in the CRM and POS.

**1. The rep.** Some gifts have a rep: the person who solicited the gift or looks after the donor. Send the rep on every line that has one:

| Column | Value |
|---|---|
| `credit_1_role` | `agent` |
| `credit_1_id` | The rep's ID in the CRM |
| `credit_1_name` | The rep's display name only, no contact details |

Leave all three empty when there is no rep. Tell us which CRM field holds the rep.

**2. A "Requires feedback" switch on one gift.** Add the switch to the gift entry screen and the POS, off by default, for a gift whose item does not normally need feedback (a one-off or unusual request). No new catalogue item is needed.

| Column | Value |
|---|---|
| `item_feedback` | `2` when the item needs feedback, **or** this gift's switch is on |
| `feedback_by_hand` | `1` when only this gift's switch is on, else empty |

`item_id` and `item_name` stay as the item the gift went to (often the cause's "most needed" item). Switching it on or off later must count as a change, so the line comes again in the next `since` read.

**A note on the gift.** When a donor asks for something special, our team types it on the donation (a note box in the POS and in manual gift entry). Send it as `gift_note`, up to 500 characters, empty when there is none. It is not the tribute, and the box should say: no contact or payment details. Editing it must count as a change.

**3. Pledges.** A gift may be entered as a pledge and paid over time. We may start the work at once, or only when the pledge is fully paid. Please tell us how pledges are stored, then send on each line that belongs to one:

| Column | Value |
|---|---|
| `pledge_id` | The pledge's ID, empty when the line is not part of a pledge |
| `pledge_total` | The amount pledged |
| `pledge_paid` | The amount paid so far |

Also tell us: does a pledge with nothing paid yet have any record we can read, and can its feedback switch be set when the pledge is made?

**4. Replaced plans.** When a donor's Direct Debit or card details change, does the recurring plan keep its `subscription_id`? If a new plan is made, send `replaces_subscription_id` on the new plan's lines, so the donor keeps the same beneficiary.

## B. Report-back

`POST <base>/report-back` with the second token:

```json
{ "items": [ { "workOrderKey": "1001", "transactionRef": "REF-1001", "lineId": "1001", "supporterId": "D1", "status": "delivered", "reportUrl": "", "updatedAt": "2026-01-01T10:00:00Z" } ] }
```

- `status` is `in_progress`, `delivered` or `reported`. Reply 200 when saved.
- The same item may be sent twice, so update rather than add.
- It may write only to its own table, nowhere else in the CRM.
- To begin with it is enough to save what arrives. Showing it in the CRM can come later.
- Later: show the status and the report link (`reportUrl`) on the donor's profile, so the donor's rep can pick up the report in the rep portal. Apply your own rule that a rep sees only their own donors. OUTCOMES does not send the link yet.

## C. General read API

| Request | Answers |
|---|---|
| `GET <base>/schema` | The list of resources, and for each its fields, types and meaning |
| `GET <base>/resources/<name>?since=&limit=&cursor=&fields=` | `{ "rows": [...], "next": "" }`. `fields` is an optional list to return only some |

Please include these resources, each with every business field **except those under "Never return"**:

| Resource | Notes |
|---|---|
| `transactions`, `transaction_lines` | Including status, dates, currency, amounts, site |
| `subscriptions` | Recurring plans, their status, schedule and counts |
| `items`, `price_lines`, `bundles` | The catalogue, including the feedback setting and quantities |
| `projects`, `causes`, `campaigns`, `intentions` | Reference lists |
| `donors` | **ID, display name, kind, centre only** |
| `centres`, `agents` | ID and display name |
| `channels`, `merchants`, `payment_modes`, `sites` | Reference lists |
| `legacy_donations` | Payments from the previous website |
| `legacy_donation_lines` | The lines of those payments, which the CRM already stores: `id`, the order `id`, `item_name` as sold, the mapped `item_id`, `cause_id`, `project_id` and `intention_id` (empty when not mapped), quantity, price, total, `is_recurring`, `subscription_id`. Not needed for day to day running. Please also offer it as an Export Centre export |

Every row has a stable `id` and, where possible, `updated_at`. Joins are by ID.

## D. Sending donor messages

The CRM keeps the email addresses, sender domain, delivery settings and unsubscribe choices. OUTCOMES never receives a mail password or a donor's address for this. OUTCOMES writes the message, the CRM delivers it.

`POST <base>/messages` with the third token:

```json
{ "messages": [ { "instructionId": "report-1001-1", "kind": "report", "donorId": "D1", "subject": "Your progress report", "html": "<p>...</p>", "text": "...", "sendDate": "2026-01-15", "urgent": false } ] }
```

Answer for each one:

```json
{ "results": [ { "instructionId": "report-1001-1", "status": "accepted", "reason": "" } ] }
```

| Field | Meaning |
|---|---|
| `instructionId` | Unique. **The same ID sent again must never email the donor twice**: answer with what happened the first time |
| `kind` | `report`, `reminder`, `released`, `renewal`, `feedback`, `continue` or `code` |
| `donorId` | The CRM donor ID. The CRM finds the address |
| `subject`, `html`, `text` | The finished message. Add your own header, footer and unsubscribe link around it |
| `sendDate` | Do not send before this day |
| `urgent` | `true` for a one-time code (`code`): send at once, within a few seconds, never in a batch |
| `status` | `accepted`, `sent`, `refused` (with a plain `reason`, for example unsubscribed or no address) or `failed` |

Then `GET <base>/messages/results?since=<ISO time>` returns the same shape for messages whose status changed, so OUTCOMES can show what was sent.

Rules for D:

- It sends **only to the address the CRM holds for that donor ID**. No address is accepted in the request.
- A reason never contains an email address.
- Limit how many messages one call (suggest 100) and one day may send, and tell us the limits.
- Messages may hold a private link to a donor's report, and sometimes its password. Do not log the body, and keep it no longer than needed to deliver it.
- The sandbox must **never send to a real address**. Record the message instead.
- Messages to MWF staff or partners (invitations, password resets) are not part of this.

Tell us: can the CRM send a single message when another system asks, which service delivers it, and how a bounce or an unsubscribe is recorded.

## What to send us

1. The base addresses of the sandbox and of live.
2. The tokens, **through a password manager or another private channel, never by email or chat**. Sandbox first.
3. The `schema` answer, or a document with the same content.
4. The exact status words for payments and plans, and the time zone of your dates.
5. For each column marked "check" in CRM-FEED-SPEC.md, where it really comes from.
6. Anything in this brief that does not fit the CRM, before you build around it.

## How we will check it

- No token, or the wrong token: refused. The read token cannot post a report-back.
- No response contains anything under "Never return".
- Reading every page with `since` empty gives the same number of lines as the CRM holds.
- Change one line in the sandbox: it appears in the next `since` read.
- Pause or cancel a plan: its lines appear with the new `plan_status`.
- A gift with a rep carries the rep's ID and name.
- A note typed on a donation arrives as `gift_note`.
- Change a donor's Direct Debit details in the sandbox and tell us whether the subscription ID stays the same.
- Switch "Requires feedback" on for one gift whose item does not need it: the line appears with `item_feedback` `2` and `feedback_by_hand` `1`.
- Post the same message twice: the donor (in the sandbox, the record) gets it once.
- Post a message with an email address in it as a field: it is not used.

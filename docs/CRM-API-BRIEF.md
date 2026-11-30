# CRM API brief (for the MWF CRM developer)

Please build a read API on the CRM for OUTCOMES, our fulfilment and donor-feedback system. Read it with [CRM-FEED-SPEC.md](CRM-FEED-SPEC.md), which defines every feed column and where we think it comes from in `mwf_crm`.

## What to build

| Part | What | When |
|---|---|---|
| A | The **feed**: one row per transaction line, in the exact shape OUTCOMES already reads | First |
| B | **Report-back**: a small endpoint where OUTCOMES records delivery status | First |
| C | A **general read API** over the other CRM records, so later fields need no new endpoint | Second |

## Rules for all of it

1. HTTPS only. Base address like `https://<crm host>/api/outcomes`, version it if you wish (`/api/outcomes/v1`).
2. `Authorization: Bearer <token>`. A long random token, never in the address. Reply 401 or 403 without it.
3. Two tokens: one that can only read (A and C), one that can only record report-backs (B). Both can be revoked and replaced.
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

## B. Report-back

`POST <base>/report-back` with the second token:

```json
{ "items": [ { "workOrderKey": "1001", "transactionRef": "REF-1001", "lineId": "1001", "supporterId": "D1", "status": "delivered", "reportUrl": "", "updatedAt": "2026-01-01T10:00:00Z" } ] }
```

- `status` is `in_progress`, `delivered` or `reported`. Reply 200 when saved.
- The same item may be sent twice, so update rather than add.
- It may write only to its own table, nowhere else in the CRM.
- To begin with it is enough to save what arrives. Showing it in the CRM can come later.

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

Every row has a stable `id` and, where possible, `updated_at`. Joins are by ID.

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

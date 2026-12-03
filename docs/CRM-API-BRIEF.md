# CRM integration brief (for the MWF CRM developer)

Version of 03/12/2026. It replaces the brief of 30/11/2026. Written against `mwf_crm` as read on 03/12/2026 (code only, no data, nothing changed). Where we name a table or a column we read it in your code; where we were not sure it says **check**.

OUTCOMES is MWF's fulfilment and donor-feedback system. It takes paid donation lines whose item needs feedback, routes each to a delivery workflow and a partner, tracks the work, and produces the report to the donor. It does not manage money and it holds no donor contact details.

## 1. Summary

| Part | What | Size for you | Priority |
|---|---|---|---|
| X | **Four columns on the Export Centre**, so files work better until the API exists | Very small | Now |
| A | **The feed**: one row per `crm_transaction_detail` line, changed since a time | Medium | 1 |
| B | **The catalogue**: items, price list lines, segments, bundles, by ID | Small | 1 |
| C | **Report-back**: OUTCOMES records delivery status against a line | Small | 2 |
| D | **Sign-in**: an OUTCOMES button in the CRM (signed launch link) | Small | 2 |
| E | **Donor messages**: OUTCOMES says what to send, the CRM's email queue sends it | Medium | 3 |
| F | **Contract v1 additions** for Salesforce: line ID and donor ID | Very small | With A |
| G | **Catalogue hygiene**: a name check before a new item is made | Small | When convenient |
| H | **B2B funding**: funders, proposals and their payments | Plan only | Later |

What changed since the last brief:

- OUTCOMES now reads the **whole catalogue before any gift exists**, so part B matters as much as the feed.
- A **segment** on a line is now meaningful to delivery (we call it a differentiator of the item). We need it by **ID**, on the line and in the catalogue.
- OUTCOMES now has its own users, roles, partners and funders, so the launch link carries more (part D).
- The outbox of donor messages is built on our side and waits for part E.
- Proposals (B2B funding) are built standalone and will connect later (part H).

## 2. How we suggest it sits in your code

These are suggestions in your own conventions. Change anything that does not fit and tell us.

| Topic | Suggestion |
|---|---|
| Location | A new entry point `api/outcomes/index.php`, apart from `api/index.php`. The website API identifies a **website** (`appId`, `secretKey`, `publicKey` checked by `get_websiteapicheck()`); this one identifies a **system**, and must never be reachable with website keys |
| Switch | Off until `.env` says `OUTCOMES_API_ENABLED=1`, as you did with `EVENTS_ENABLED` |
| Tokens | A new table, for example `crm_outcomes_tokens`: a **hash** of each token (as `crm_user_invites` keeps only a hash), its scope (`read`, `report`, `message`), the websites it may read, when it was last used, revoked or not. Sent as `Authorization: Bearer <token>` |
| Shape | Today our reader calls `GET <base>/feed?since=` and `POST <base>/report-back`. If you would rather keep your `method_name` dispatch with a JSON body, say so: our reader is one small file and we will change it |
| Database | Read through views with named columns (no `SELECT *`), with a MySQL user that has SELECT on those views only |
| Log | One row per call (token, method, row count, time), like `crm_salesforce_synclog` but **without the payload** |
| Migrations | Numbered, additive and idempotent, with a WHY note, as yours already are |
| Sandbox | The same API on `sandbox.minhajwelfare.org` first |

Rules for every part:

1. HTTPS only. No token in an address.
2. One token per scope. The read token cannot write.
3. Rate limit it.
4. We host on Vercel, which has no fixed outgoing IP address, so please do not rely on an IP allow list.
5. Values as text, empty text when there is nothing. Dates as ISO 8601 **with the site's offset**, as `salesforce::site_time()` already produces.

### Sites and organisations

Your migration 043 makes each website its own legal entity, and a donor a (site, email) pair. So:

- Every row carries `site` (the entity code you already hold in `crm_setting_salesforce.entity_id`, for example `UK`) and `website_id`.
- A token is limited to named websites.
- In OUTCOMES every record belongs to an organisation. To begin with one OUTCOMES organisation reads the UK site. Tell us if `donor_id` could ever be the same number on two sites (we believe not, since `crm_donors.donor_id` is one sequence).

## 3. Never return, from any part

- Donor email, phone, postal address, postcode, date of birth (`crm_transaction_donor`, `crm_donors` contact columns)
- Card or bank details: `card_no`, `card_identifier`, `txn_no`, gateway references, mandates
- Gift Aid declarations and taxpayer status
- Passwords, hashes, session tokens, API keys
- `crm_items.item_internal`, and internal notes about a donor (`donor_remarks`)
- Staff details beyond a user ID and display name

One exception exists and stays off unless MWF asks in writing: `supporter_email`, see [CRM-FEED-SPEC.md](CRM-FEED-SPEC.md).

## X. Now: four columns on the Export Centre

Until the API exists OUTCOMES runs on Export Centre files. Four IDs are in the database but not in the files. In `include/exportcentre/engine/catalogue.php`, beside the existing line fields:

```php
$add('segment_id',    'Segment ID',         'Line',     'dt.segment',    'int', '', array('dt'));
$add('bundle_id',     'Bundle ID',          'Line',     'dt.id_bundle',  'int', '', array('dt'));
$add('price_line_id', 'Price list line ID', 'Line',     'dt.id_vdetail', 'int', '', array('dt'));
$add('order_type',    'Order type',         'Donation', 't.txn_type',    'int', '', array('t'));
```

Then add the four keys to `fields` in `types/donation_lines.php`. In the catalogue file (`types/catalog_prices.php`) `cp_line_id` is already there; please add `cp_segment_id` and `cp_bundle_id` beside `cp_segment` and `cp_bundle`.

Why: a line prints its segment and bundle **by name**. A renamed segment then breaks the join, and two segments with one name cannot be told apart.

## A. The feed

`GET <base>/feed?since=<ISO time>&limit=<n>&cursor=<text>`

```json
{ "rows": [ { "line_id": "1001", "transaction_id": "880", "transaction_ref": "UK-000880", "status": "2" } ], "next": "" }
```

- One row per `crm_transaction_detail` row.
- `since` returns every line that **changed** after that time: new, paid, refunded, cancelled, deleted, superseded, or whose plan changed status. Without `since`, everything from 23/01/2026.
- At most `limit` rows (default and maximum 1,000) in a stable order. `next` is the cursor of the following page, empty on the last.
- A deleted or superseded line is **returned and marked**, never dropped. OUTCOMES needs to know a gift went away.
- A page answers within 10 seconds.

**Keeping in sync is the point of `since`.** A gift is not finished when it is first sent. Its status can change months later (a refund, a cancellation), its donor's name can be corrected, and its plate name can be added or changed. OUTCOMES must hear of each. So a change to the order, the line, the plan, **the donor's display name, the tribute or the plate name** must bring the line again in the next `since` read.

**Question first:** which columns tell you a row changed? We need one `updated_at` per row that moves when the order (`crm_transaction`), the line (`crm_transaction_detail`) or its plan (`crm_subscriptions`) changes, including a refund and a plan pause. If `date_modify` is not kept on all three, tell us what is.

### A1. Columns OUTCOMES reads today

| Feed column | From | Notes |
|---|---|---|
| `line_id` | `crm_transaction_detail.id` | The key. OUTCOMES identifies a work order by this alone, so it must never be reused |
| `transaction_id` | `crm_transaction.id` | New. The number you send Salesforce as `donationId` |
| `transaction_ref` | `crm_transaction.order_reference` | |
| `status` | `crm_transaction.status` | Send the number. We read 2 as Paid, 3 Failed, 4 Refunded, 5 Cancelled, anything else as not final, as `donation_skip_reason()` does |
| `is_deleted` | `crm_transaction.is_deleted` | |
| `superseded_by` | `crm_transaction.superseded_by` | The order the donor paid instead |
| `paid_at` | `paid_date`, else `dated` | In the site's time, as contract v1 does |
| `site`, `website_id` | `crm_setting_salesforce.entity_id`, `crm_transaction.id_website` | |
| `supporter_id` | `crm_transaction.id_donor` | The ID only |
| `supporter_name` | The donor's name on this order (`crm_transaction_donor`), or `donor_company` | Display name only |
| `supporter_kind` | `organisation` when `donor_company` is filled, else empty | |
| `group_name` | The organisation (forum) the order is attributed to (`ORGS.org_name`) | **Check** the column `post_order.php` writes `$api_id_org` to |
| `channel` | `'POS / staff'` when `t.id_added > 0`, else `'Website'` | As your export's Source column. Contract v1 notes Centre portal orders are not told apart yet: same here |
| `merchant`, `payment_mode` | `m.merchant_name`, `p.pmode_name` | Names only |
| `item_id`, `item_code`, `item_name` | `dt.id_item`, `crm_items.item_code`, `item_name` | `item_code` (MWF-EDU-001, migration 075) is what OUTCOMES matches on |
| `item_feedback` | `crm_items.item_feedback` | 1 Acknowledgement only, 2 Feedback report (migration 074) |
| `is_recurring` | `dt.is_recurring` | |
| `subscription_id`, `instalment_number` | `dt.id_subscription`, `dt.installment_no` | |
| `instalment_count` | `crm_subscriptions.installment_limit` | Empty when NULL (until cancelled) |
| `plan_status` | `crm_subscriptions.sub_status` | We have seen `pending`, `active`, `past_due`, `paused`, `cancelled`. Tell us the full list, and how a plan that reached its limit is shown |
| `plan_next_due` | `crm_subscriptions.next_billing_date` | |
| `plan_paid` | Paid instalments so far | As `plan_paid_count` in the Recurring plans export |
| `plan_carried_over` | 1 when the plan's key starts `archive:` | As `exportcentre_plan_legacy_sql()` |
| `quantity`, `amount`, `line_total` | `dt.qty`, `dt.price`, `dt.total` | For reference only |
| `currency` | `crm_setting_currency.currency_code` by `t.id_currency` | |
| `bundle_qty` | The quantity of the line's bundle | Empty when `dt.id_bundle` is 0 |
| `period_count` | For a one-off line, the instalment plan length of its price list line | Empty when `dt.id_vdetail` is 0 |
| `project_name`, `cause`, `intention` | `pr.project_name`, `ca.cause_name`, `it.intention_name` | |
| `tribute` | `dt.tribute_names` | Up to 500 characters |
| `custom_amount` | 1 when the item is the Custom Amount item | **Check** how you tell it |

### A2. New columns, please add

| Feed column | From | Why |
|---|---|---|
| `order_type` | `crm_transaction.txn_type` | 1 donation, 2 event booking, 3 carried plan (`order_types.php`). OUTCOMES takes type 1 only. A type 3 line tells us the plan's opening order is not a payment. Type 2 has no lines, so it never appears |
| `segment_id`, `segment_name` | `dt.segment`, `crm_setting_segments.segment_name` | The differentiator. Empty when 0 |
| `bundle_id`, `bundle_name` | `dt.id_bundle` and its name | |
| `price_line_id` | `dt.id_vdetail` | The price list line the donor chose. 0 on legacy imports and activated subscriptions, as you noted: send empty |
| `locations` | `dt.locations` | A label for us, not a key |
| `cause_id`, `project_id`, `post_id` | `dt.id_cause`, `dt.id_project`, `dt.id_post` | IDs beside the names |
| `item_platename` | `crm_items.item_platename` | 1 when the item carries a plate |
| `plate_name` | See the question below | |
| `donor_note` | `crm_transaction.donor_notes` | **Only** for a line whose item has `item_platename` = 1 and no plate name. See below |
| `gift_note` | `crm_transaction.remarks` | The note our team types on a donation. **Check** this is where the POS note box saves |
| `auto_expired` | 1 when `auto_expired_at` is set | A checkout that never completed |
| `replaces_subscription_id` | The plan this plan replaced | Only if a changed card or Direct Debit makes a new `crm_subscriptions` row. Tell us whether it does |
| `updated_at` | See the question above | |

**Plate names, a question.** `crm_items.item_platename` says an item carries a plate, and the POS has one "name-plate / tribute" editor that saves to `tribute_names`. Is the plate name therefore `dt.tribute_names` on an item with `item_platename` = 1, or is there a separate column since plate names were switched on? Until about 12/2026 donors typed plate names in the checkout comments box (`donor_notes`). For those older orders OUTCOMES will show the note beside the gift, suggest a name, and a person confirms it. That is why `donor_note` is asked for, and only on plate items with no plate name. The note belongs to the whole order, so the same text comes on each such line of it.

**The rep.** The last brief asked for the rep on a gift as `credit_1_role` (`agent`), `credit_1_id`, `credit_1_name`. We found `id_agent` only on the legacy tables. On a live order, is the rep the staff user in `t.id_added`, or is it held elsewhere, or not held? If it is held, send the user ID and display name only.

**Still wanted from the last brief, when they exist in the CRM:** a "Requires feedback" switch on one gift (`feedback_by_hand`), and pledges (`pledge_id`, `pledge_total`, `pledge_paid`). Neither exists in the code we read. Tell us if they are planned.

**A data question.** In the rehearsal, 240 website gifts in Salesforce were not in the CRM files. Are there paid website orders the Donation lines export leaves out (a filter, a site, a date range)?

## B. The catalogue

OUTCOMES sets an item up for delivery before the first gift arrives, and a partner agrees to deliver named items at a rate. So it reads the catalogue as records with IDs.

`GET <base>/catalogue/<resource>?since=&limit=&cursor=` answering `{ "rows": [...], "next": "" }`.

| Resource | From | Fields |
|---|---|---|
| `items` | `crm_items` | `item_id`, `item_code`, `item_code_old`, `item_name`, status, deleted, `cause_id`, `item_feedback`, `item_platename`, `item_tribute`, `item_recurring`, `item_zakat`, date added. **Not** `item_internal` |
| `causes` | `crm_causes` | `cause_id`, code (three letters), name, status |
| `projects` | `crm_projects` | `project_id`, name, status |
| `segments` | `crm_setting_segments` | `segment_id`, `segment_name`, `segment_location`, status |
| `bundles` | The item bundles table | `bundle_id`, `item_id`, `bundle_name`, quantity |
| `price_lines` | `crm_variantsdetail` | `price_line_id` (the ID a donation line holds in `id_vdetail`), `item_id`, `project_id`, `segment_id`, locations, currency, price, instalments, `frequency_continuous`, status |
| `intentions` | The intentions list | ID, name |
| `sites` | `crm_setting_websites` | `website_id`, entity code, name, currency, time zone |

Rules we rely on, please confirm each:

1. `item_code` never changes once given (migration 075).
2. A segment or a bundle is never a new item.
3. A deleted or switched-off item, segment or price line is **kept and marked**, never removed, so a past gift can still be read.
4. When two items are merged, the old item stays as an inactive record with its code. Past lines keep their `id_item`.

## C. Report-back

`POST <base>/report-back` with the report token:

```json
{ "items": [ { "workOrderKey": "1001", "lineId": "1001", "transactionRef": "UK-000880", "supporterId": "D1", "status": "delivered", "reportUrl": "", "updatedAt": "2026-12-03T10:00:00Z" } ] }
```

| Rule | Detail |
|---|---|
| Where it is saved | A table of its own, for example `crm_outcomes_status`, one row per `line_id`. It writes nowhere else |
| Repeats | The same item may arrive twice: update, do not add |
| `status` | `in_progress`, `delivered` or `reported` |
| `reportUrl` | https, empty until a report exists. OUTCOMES does not send it yet |
| Unknown line | Answer 200 with that line listed under `unknown`, so one bad row does not fail the batch |
| First step | Save what arrives. Showing it can follow |
| Later | Show the status on the donation's screen and in `get_donordashboard`, so a donor sees "delivered" on their own gift. Apply your own forum scope |

Nothing about money, contact details or a beneficiary is ever sent.

## D. Sign-in from the CRM

Full detail is in [LAUNCH-SPEC.md](LAUNCH-SPEC.md), with a PHP function you can paste. In short: a button in the CRM builds a link signed with HMAC-SHA256 and a shared secret, valid for 60 seconds, used once. OUTCOMES checks it and signs the person in for one hour. OUTCOMES stores no CRM password.

| For you | Detail |
|---|---|
| Permissions | Register the `outcomes.*` permissions of LAUNCH-SPEC in `include/functions/permissions.php`, so they appear in your Roles matrix. Show the button only to a role holding `outcomes.access` |
| Finer roles | Optional: `outcomes.area.<area>.view`, `.edit`, `.delete` for the areas `gifts`, `assignment`, `progress`, `beneficiaries`, `partners`, `proposals`, `setup`, `communications` |
| `org` claim | The OUTCOMES organisation's short code. We will give you the code for each site |
| `sub`, `name` | `crm_users.user_id` and the display name. Nothing else about the person |
| Secret | `OUTCOMES_LAUNCH_SECRET` in `.env`, never in a page or the repository |
| Sign out everywhere | Your `session_epoch` (migration 070) ends CRM sessions at once. The OUTCOMES session lasts up to one hour more. A small endpoint "does user N still hold these permissions?" would close that gap: optional |

Not wanted yet: donor, partner or funder sign-in through the CRM. Partners and funders sign in to OUTCOMES directly.

## E. Donor messages

OUTCOMES writes the message (a progress report, a payment reminder, a renewal invitation, a feedback request). The CRM delivers it, because the CRM holds the address, the sender and the consent. OUTCOMES never receives an address for this.

`POST <base>/messages` with the message token:

```json
{ "messages": [ { "instructionId": "report-1001-1", "kind": "report", "donorId": "D1", "siteId": "1", "subject": "Your progress report", "html": "<p>...</p>", "text": "...", "sendDate": "2026-12-15", "urgent": false } ] }
```

```json
{ "results": [ { "instructionId": "report-1001-1", "status": "accepted", "reason": "" } ] }
```

Then `GET <base>/messages/results?since=<ISO time>` returns the same shape for messages whose status changed.

| Field | Meaning |
|---|---|
| `instructionId` | Unique. **The same ID sent again must never email the donor twice.** Answer with what happened the first time. A unique key on this column is the simplest way |
| `kind` | `report`, `reminder`, `released`, `renewal`, `feedback`, `continue` or `code` |
| `donorId`, `siteId` | The CRM finds the address from `crm_donors` for that site. **No address is accepted in the request** |
| `subject`, `html`, `text` | The finished content |
| `sendDate` | Do not send before this day |
| `urgent` | `true` for a one-time code: send within seconds, never in a batch |
| `status` | `accepted`, `sent`, `refused` (with a plain reason: unsubscribed, no address) or `failed` |

How we think it fits your code:

- Queue it through the existing email queue and Microsoft Graph sender, with the per-website sender (`email_send_as_site()`).
- Treat the content as **content only** and wrap it with `email_wrap_layout()`, as templates are since migration 062. A new email template type for "OUTCOMES message" would let MWF set the layout per site.
- Respect `donor_sendemail`. A donor who said no is `refused`, not sent.
- Do not log the body: it can hold a private link to a donor's report. Keep it only until delivered.
- On the sandbox, record the message and send to nobody.

Tell us: how a bounce is recorded, the daily limit, and whether a single message can be sent at once when another system asks.

## F. Contract v1 additions (Salesforce)

Some gifts reach OUTCOMES from Salesforce (Direct Debit, bank, cash) and some from the CRM. The same website gift is in both, so we must recognise it. Two small additions to `salesforce::map_transaction_to_payload()` would make that exact. They need the Salesforce team to accept and store them, so please agree it with them (the same request is in their brief).

| Add | Where | Value | Why |
|---|---|---|---|
| `lineId` | Each entry of `items` | `(string) $item['id']` | Today a gift with two lines of one item cannot be matched line to line. This is the key OUTCOMES uses |
| `crmDonorId` | `donor` | `(string) $txn['id_donor']` | Salesforce holds no CRM donor ID today, so "is this the same donor?" is guessed from names. 63 doubtful pairs in the rehearsal |
| `priceLineId` | Each entry of `items` | `(string) $item['id_vdetail']`, left out when 0 | Optional |

`itemId`, `itemSegmentId`, `itemBundleId` and `subscription.subscriptionId` are already sent. Thank you: those are exactly the keys we need on the Salesforce side.

## G. Catalogue hygiene: check the name before a new item

MWF found items that should have been segments of an existing item (Marriage Support and Marriage Support with Furniture beside Family Startup; three Winter Kit items). OUTCOMES now asks "is this the same one?" before saving a look-alike name, and it has helped. A suggestion for the item form:

1. On save of a **new** item, compare its name with every item that is not deleted, ignoring capitals, punctuation and small words (the, of, with, and).
2. Call it a possible match when every word of one name is in the other ("Winter Kit", "Winter Kit with Blanket"), when the names are the same without spaces, or when one word differs by one letter.
3. Ask one question with three answers: **Add a segment to that item**, **Add a bundle to that item**, **It is a different item** (with a reason, kept on the item).
4. A report over the existing items listing the possible matches, so the team can tidy the current list.

Our rule is one small pure function with tests (`modules/33-look-alike/look-alike.ts` in the OUTCOMES repository). You are welcome to port it.

Also: Ration Pack (MWF-HFD-007) and Winter Kit with Blanket (MWF-SHL-010) have a Palestine price with no segment. Those lines can only be told apart by location. A segment on them would make them readable by ID.

## H. Later: B2B funding (plan only, nothing to build yet)

OUTCOMES now handles funders (a business or a sister organisation) that agree a proposal with a price list and pay in stages. Each payment releases work. It runs standalone today. When the CRM connects, we expect to need:

| Need | Thought in your terms |
|---|---|
| A funder record | A donor with `donor_company`, or an organisation in `ORGS`. Which is right? |
| A payment against a proposal | A new `txn_type` (4, "B2B payment"), a header with the proposal reference and amount, kept out of `donations_only()` like the other types |
| A catalogue per funder | Price list lines limited to a funder |
| Funder sign-in | The launch link of part D with a `funder` claim |

Please tell us whether this fits, before either side designs further.

## What to send us

1. The base addresses of the sandbox and of live.
2. The tokens, **through a password manager or another private channel, never by email or chat**. Sandbox first.
3. The exact words or numbers of every status: order status, `sub_status`, `txn_type`.
4. Answers to the questions in this brief: what marks a row as changed; the plate name column; the rep; where `$api_id_org` is saved; whether a changed card makes a new plan; the 240 website gifts.
5. Anything here that does not fit the CRM, before you build around it.

## How we will check it

- No token, a website's keys, or the wrong scope: refused.
- No answer holds anything under "Never return".
- Reading every page with no `since` gives the same number of type 1 lines as `crm_transaction_detail` holds for the token's websites.
- Refund one order on the sandbox: its lines come in the next `since` read with status 4.
- Pause a plan: its lines come with `plan_status` `paused`.
- Delete an order: its lines come with `is_deleted` 1.
- A line with a segment carries `segment_id`, and that ID is in `catalogue/segments`.
- A carried plan's opening order comes with `order_type` 3.
- Post the same report-back twice: one row.
- Post the same message twice: the sandbox records one.
- Post a message with an address in it: the address is not used.

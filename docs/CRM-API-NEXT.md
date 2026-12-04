# CRM API: what to add next (for the MWF CRM developer)

Written 03/12/2026, after the first version of the Outcomes API was tested. It adds to [CRM-API-BRIEF.md](CRM-API-BRIEF.md) and changes nothing in it.

## First: thank you, it works

OUTCOMES connected to `api/outcomes/v1` on the sandbox on 03/12/2026 and every check passed: the key was accepted, `schema` listed 66 columns, `feed` returned rows and a `next` cursor, and a pick-up read the gifts in. We read your code (`api/outcomes/index.php`, `include/functions/outcomes.php`) and adapted our reader to it: it follows `next` to the last page, and uses the read key and the write key separately.

## Nothing changes for the keys

The same two keys carry on. What follows is **new addresses under the same base, opened by the same read key**. No new key, no new scope, no change to Integrations > Connections > Outcomes.

In your code that is one more entry in `$ocNeeds`, beside `feed` and `schema`:

```php
$ocNeeds = array('feed' => array('GET', 'read'), 'schema' => array('GET', 'read'), 'catalogue' => array('GET', 'read'), 'report-back' => array('POST', 'write'));
```

## 1. The catalogue (part B of the brief): the one thing we need now

**Why.** The feed tells OUTCOMES about an item only when a gift for it arrives. OUTCOMES also needs the items that have no gift yet, and the segments, bundles and price list lines by ID, so that:

- an item can be set up for delivery before its first gift;
- a gift held only in Salesforce can be matched to the CRM item it belongs to;
- a segment on a line (`segment_id`, which you already send) can be shown by name and given its own partners and rate.

Today a person uploads the Export Centre's Catalogue files by hand for this. The call below replaces that upload.

**The call.**

`GET <base>/catalogue?resource=<name>&since=<ISO 8601 UTC>&limit=<n>&cursor=<text>`

It answers in the shape `feed` already uses, so our reader needs nothing new:

```json
{ "rows": [ { "item_id": "12", "item_code": "MWF-WFA-003" } ], "next": "", "count": 1, "server_time": "2026-12-03T19:00:00Z" }
```

- Every value as text, empty text for nothing, as in the feed.
- `since` is optional. Without it, everything. With it, rows changed after it.
- A row that was deleted or switched off is **returned and marked**, never left out. A past gift still points at it.
- Limited to the websites of the connection (`$ocConn['site_ids']`), as the feed is, where a resource belongs to a website.
- Please list each resource and its fields in `schema`, as you did for `feed`.

**The resources.** We suggest `resource` as a parameter so it stays one route. One function per resource beside `outcomes_feed_page()` would fit how you have written the rest.

| `resource` | From | Fields |
|---|---|---|
| `items` | `crm_items` | `item_id`, `item_code`, `item_code_old`, `item_name`, `item_status`, `is_deleted`, `cause_id`, `item_feedback`, `item_platename`, `item_tribute`, `item_recurring`, `item_zakat`, `date_added`, `updated_at` |
| `causes` | `crm_causes` | `cause_id`, `cause_code`, `cause_name`, `cause_status`, `is_deleted` |
| `projects` | `crm_projects` | `project_id`, `project_name`, `project_status`, `is_deleted` |
| `segments` | `crm_setting_segments` | `segment_id`, `segment_name`, `segment_location`, `segment_status`, `is_deleted` |
| `bundles` | the item bundles table | `bundle_id`, `item_id`, `bundle_name`, `bundle_qty`, `is_deleted` |
| `price_lines` | `crm_variantsdetail` | `price_line_id` (what a donation line holds in `id_vdetail`), `price_list_id`, `item_id`, `project_id`, `segment_id`, `locations`, `currency`, `price`, `instalments`, `frequency_continuous`, `status`, `is_deleted`, `website_id` |
| `sites` | `crm_setting_websites` | `website_id`, `site` (the entity code), `website_name`, `currency`, `site_time_zone` |

**Never in it:** `crm_items.item_internal` (staff notes), and anything about a donor.

**Four rules we rely on. Please tell us if any is not true:**

1. An item's `item_code` never changes once given.
2. A segment or a bundle is never a new item.
3. A deleted or switched-off item, segment, bundle or price list line stays as a record.
4. The IDs here are the same ones the feed sends in `item_id`, `segment_id`, `bundle_id`, `price_line_id`, `price_list_id`.

**OUTCOMES is ready for it (04/12/2026).** Our reader asks `GET <base>/catalogue?resource=items&limit=1000` with the read key, and follows `next`. If you built it as `GET <base>/catalogue/items` instead, that is read too: nothing to change on your side. Until the call exists we get a 404 and carry on with the file.

**How we will check it:** every `item_id`, `segment_id`, `bundle_id` and `price_line_id` that appears in the feed is found in the matching resource; the number of rows of `items` equals the number of items in the CRM, deleted ones included; switch an item off on the sandbox and it comes in the next `since` read, marked.

## 1b. Two small things on the feed, found on the first live read (03/12/2026)

The first live read worked: 8,546 lines in one run, and every gift matched the Export Centre files of the same day, line for line. Two gaps:

1. ~~Please add `receipt_no` to the feed.~~ **Not needed (04/12/2026).** You told us the order reference carries the same number. We checked it on the files of 03/12/2026: every order reference is a site prefix, a hyphen and the Order No, and an order with no reference sends the Order No alone. OUTCOMES now reads the order number from `transaction_ref` (DECISIONS 499). Please keep that shape; if a site ever builds its reference another way, tell us.
2. **The live connection covers the UK website only.** Four USA gifts that are in the files did not come through. Please tick the USA website on Integrations > Connections > Outcomes for live (or tell MWF where to do it).

## 2. Three questions about the feed you built

Short answers are enough.

1. **What moves `updated_at`?** We rely on a later read bringing a gift again when its order is refunded or cancelled, when its plan is paused, when the **donor's name is corrected**, and when a **tribute or plate name is added or changed**. Does `updated_at` move for the last two?
2. **The rep.** The feed has no rep columns. Is the person who brought the gift in held on a live order (we found `id_agent` only on the legacy tables), or is `t.id_added` the nearest thing?
3. **`plate_name` and `tribute`.** You send both. Which column does `plate_name` come from, and is it filled only for an item with `item_platename` = 1?

## 3. Still to come from the brief, no hurry

Listed so nothing is lost. None of these block us today.

| Part of the brief | What | State |
|---|---|---|
| A. The feed | Built | Done, thank you |
| C. Report-back | Built | Done. We will try it from an OUTCOMES sandbox with the write key |
| B. The catalogue | Section 1 above | **Next** |
| F. Contract v1 additions | `lineId` on each item and `crmDonorId` on the donor, in what the CRM sends Salesforce. We have asked the Salesforce team to accept them | When both teams agree |
| X. Export Centre columns | Segment ID, bundle ID, price list line ID and order type on the Donation lines export | Only useful until the catalogue call exists. Skip it if section 1 is quick |
| D. Sign-in from the CRM | An OUTCOMES button with a signed link ([LAUNCH-SPEC.md](LAUNCH-SPEC.md)) | Later |
| E. Donor messages | OUTCOMES writes a message, the CRM's email queue sends it | Later |
| G. Name check for a new item | A possible-match question before a look-alike item is made | When convenient |

## 4. One thing to plan for, nothing to build yet

Reps collect cash and enter it later, and bank it later still. Today OUTCOMES only hears of such a gift once it is banked. When the POS app lets a rep enter a gift on the day:

- please mark the gift as **held by the rep** until it is banked (a status or a flag), and send it in the feed from the day it is entered;
- when the rep banks several gifts in one deposit, give the deposit an ID and put it on each of its gifts.

OUTCOMES will then start the work from the day the donor paid, and show which gifts are not banked yet.

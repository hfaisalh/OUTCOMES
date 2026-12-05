# How does the CRM give gifts to Amal Platform, and what does it hold back?

**Short answer.** Amal Platform calls the CRM; the CRM never calls Amal Platform. It reads one row for each line of an order (the feed), and it tells the CRM how the work is going (the report-back). The CRM has one connection for this, with one read key and one report-back key, and it covers only the websites ticked on it.

## Where it is set

In the CRM: Integrations > Connections > Outcomes. Super admins only. It has an on and off switch, the list of websites, the two keys, a log of every call and the last report-backs.

In Amal Platform: Data > Read the CRM directly. An internal organisation can use the shared connection instead of typing the keys (DECISIONS 502).

## One connection for every country

The CRM holds one Outcomes connection. Making a new key stops the old one at once, so there cannot be a key for each country. Every country's office in Amal Platform therefore reads through the same connection, and Amal Platform holds each organisation to its own sites with the site lock (DECISIONS 500). A website that is not ticked on the connection sends nothing, and a report-back about one of its lines is refused.

## The three calls

| Call | Key | What it does |
|---|---|---|
| `feed` | Read | One row for each line of an order, oldest change first, 1,000 rows a page. With a "changed since" time it gives only what changed after it. |
| `schema` | Read | The list of columns and what each means. |
| `report-back` | Report-back | Amal Platform says a line is in progress, delivered or reported, with the report's link. |

There is no call for the catalogue or for donor messages yet. A key may make 120 calls a minute.

## What makes a gift come again

On a "changed since" read a line comes again when any of these changed:

- the order: paid, refunded, cancelled, replaced by another order, expired or deleted;
- its plan: paused, cancelled, amount or next date changed;
- its item in the catalogue (every line of that item comes again);
- anything written to the order's log: a tribute or plate name changed, the order marked for a feedback report.

It does **not** come again when:

- a plan's cause, item, post or project is corrected on the plan's Assignment tab;
- the donor's own record is renamed.

For those, press **Read everything again** on the Data page. The CRM developer has been asked to close the first one ([CRM-API-NEXT.md](../CRM-API-NEXT.md), section 2b).

A row can arrive twice. That is on purpose (the CRM looks back a little so nothing is missed), and Amal Platform keeps one line for each line number.

## What the CRM never gives

- The donor's email, phone and address.
- Card and payment gateway details.
- Gift Aid declarations.
- What staff write on an order. Such notes can hold bank details.

An email address, a phone number or an account number typed into a name, a tribute, a plate name or a donor's note arrives as "[email removed]" or "[number removed]". Check a plaque's wording for these before it is made.

## Facts worth knowing

- **Feedback.** `item_feedback` is 2 when the item asks for a feedback report, or when staff marked that one order by hand (Donations > an order > Mark for feedback report). `feedback_by_hand` says which.
- **Plate name.** The tribute names of an item that carries a plate. The donor's note is sent only for a plate item with no plate name.
- **The rep.** The CRM holds no rep on an order. The feed only says "Website" or "POS / staff".
- **Dates.** The paid date and the order date are in the time of the website the order came from. The "changed" time is in UTC.
- **A line removed from an unpaid order** is not kept by the CRM. It simply stops appearing.
- **Report-backs** are stored in the CRM and shown on the connection's own window (the last 20). They do not show on the order.

## The CRM can also push to other tools

The same Integrations module sends events by webhook to tools such as Zapier or Power Automate: a donation paid, failed, refunded or cancelled, a plan changed, a donor added or changed. Amal Platform does not use this. Salesforce keeps its own sync and only shows on the same page.

**How sure.** Confirmed: read in the CRM's code on 04/12/2026 (`api/outcomes/index.php`, `include/functions/outcomes.php`, `migrations/092_outcomes_api.php`, `include/db.classes/subassign.php`). The reading side is confirmed in Amal Platform (`modules/01c-crm-connector/reader.ts`, `feed.ts`).

**Sources.** DECISIONS 380, 476, 499, 500, 502; [CRM-API-BRIEF.md](../CRM-API-BRIEF.md); [CRM-API-NEXT.md](../CRM-API-NEXT.md).

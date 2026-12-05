# Module 0: Platform (sign-in, storage, pick-up)

## Purpose
The server side of OUTCOMES: signing people in from the CRM (DECISIONS 32), storing setups and work orders per organisation, and the pick-up that reads the CRM, creates work orders and reports back (DECISIONS 20, 28 to 31).

## Inputs
- A launch token from the CRM (`docs/LAUNCH-SPEC.md`).
- The CRM feed (`docs/CRM-FEED-SPEC.md`), read through Module 1c.
- Environment variables (`docs/SERVER-SETUP.md`).

## Outputs
- A session cookie, and JSON for the page: who is signed in, the setup, work orders and the last pick-up.
- Work orders saved per organisation, and status sent back to the CRM.

## Files
| File | What it does |
|---|---|
| `launch-token.ts` | Signs and checks tokens. Launch tokens live 2 minutes at most, sessions one hour |
| `http.ts` | The shared pieces of every endpoint: request and response shapes, the dependencies, JSON and text answers, who is signed in, the permission check |
| `handlers.ts` | The endpoints as plain functions: launch, logout, me, config, work orders, pick-up, import, audits, triage, exclude |
| `outcomes-handler.ts` | The Outcomes endpoint: checks who is asking, builds the state, hands a change to the action in the table and saves. Answers every request with the whole picture (`reply`). The actions live in `outcomes/`, one file per feature (items, assignment, agreements, release, allocation, progress, confirmation, sample, beneficiaries, automation, types, records, settings, projects). `outcomes/table.ts` lists every action name. To add an action: write one function in its feature file and add one line to the table (exact names first, then prefixes, then the projects handler for the rest) |
| `store.ts` | The storage interface, and a memory version for tests and demos |
| `pg-store.ts`, `../../sql/` | The Postgres version and its tables (001 tables, 002 setup version, 003 change log, 004 record tables) |
| `record-tables.ts` | How a setup is split into its document and its lists of records, and put back (pure) |
| `change-log.ts` | What a save changed, for the change log (pure) |
| `/api/import`, `/api/audits` | Uploads of CRM export files, and the audit history (DECISIONS 43). Sign-in is by email and password for everyone (DECISIONS 333, 334) |
| `pickup.ts` | One pick-up for one organisation, and rerouting when an item is sorted |
| `../../api/*.ts` | Thin Vercel files. `_server.ts` reads the environment and wires the database |

## Rules
- The organisation comes from the signed session, never from the request. Tested: one organisation cannot see another's work orders.
- Each endpoint needs a permission. A launch token works once and cannot be used as a session.
- A change to the work also needs Edit of the area it belongs to (`needEdit` in `http.ts`, DECISIONS 433). What a person signs in with comes from their role, the saved roles and their own exceptions (`modules/30-privileges`).
- A pick-up is safe to repeat. A failure is recorded in plain English and earlier work is kept. The last good time only moves forward on success.
- Changes in the CRM after a work order exists are held for review, never applied.
- With no `DATABASE_URL` a temporary memory store is used and the page says so.

## Not built yet
- Refreshing a session by asking the CRM (needs a CRM endpoint).
- Writing feedback report links (Module 7 supplies them to the report-back step).
- Audit log of who changed what. (The batch audit is built, see `modules/01f-batch-audit/`.)

## How to test
`npm test`. The handlers are tested without a network, using the memory store and invented data.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| backups.ts | backups of everything an organisation holds (DECISIONS 470): one every night for every organisation, and one whenever an administrator presses Back up now |
| catalogue-handler.ts | lets an organisation keep its catalogue of items on its own, before any gift has arrived (DECISIONS 450), so workflows and benefits can be set up first |
| change-log.ts | works out what a save changed, for the change log (DECISIONS 235 step 2, docs/DATABASE-REVIEW.md) |
| crm-catalogue.ts | the "Read the catalogue" request (DECISIONS 481): asks the organisation's CRM for its items through the connection already saved, and keeps them as the... |
| crm-connection.ts | checks and applies the two requests about an organisation's direct CRM connection (DECISIONS 467, 468): set it, and try it |
| dashboard-view.ts | what a person who may only see dashboards is sent (DECISIONS 379): the same records the figures are counted from, with everything that identifies a donor, a... |
| funder-handler.ts | a funder's sign-in on /api/outcomes (DECISIONS 417) |
| funder-payments.ts | the pick-up's step for funder payments (DECISIONS 505) |
| funder-users.ts | a funder managing its own people (DECISIONS 417, 421), with the funder's roles (administrator, programmes manager, manager, compliance manager) |
| guard.ts | two small protections for the server (DECISIONS 291): a limit on wrong sign-in tries, and a refusal of requests that change something but come from another... |
| handlers.ts | the server's endpoints written as plain functions: a request goes in, a response comes out |
| http.ts | the small shared pieces every endpoint uses (DECISIONS 233): the request and response shapes, the dependencies an endpoint is given, the JSON and text... |
| import-extras.ts | the two things an upload keeps beside the gifts: the CRM's whole catalogue (DECISIONS 387) and what each Salesforce benefit became (DECISIONS 388) |
| launch-token.ts | makes and checks the signed tokens used for sign-in (DECISIONS 32) |
| logins.ts | the test sign-in accounts (DECISIONS 250) |
| mailer.ts | the server's link to an organisation's mail (DECISIONS 357, 358): Microsoft 365 through Graph, or an SMTP server: makes a Mailer from the saved settings and... |
| one-person.ts | lets one person use several organisations with one email and one password (DECISIONS 473), as the account menus of Microsoft, Google and Facebook do |
| org-delete-handler.ts | deletes a sandbox from the platform console (DECISIONS 440): the organisation with everything it holds, the super partner links it is part of, and, when... |
| org-people.ts | a partner or a funder managing its own people (DECISIONS 417, 421) |
| outcomes-handler.ts | the /api/outcomes endpoint (DECISIONS 233) |
| partner-handler.ts | the partner's own slice, its answers to gifts (accept or refuse) (DECISIONS 254), and its own beneficiaries (add and complete, DECISIONS 260) (DECISIONS... |
| partner-users.ts | a partner managing its own people (DECISIONS 421), with the partner's roles (administrator, field officer, viewer) |
| pg-store.ts | the Store (store.ts) on a Postgres database |
| photo.ts | a person's own profile photo, and the small round pictures who-am-I sends for the account menu (DECISIONS 535) |
| pickup-one.ts | runs the pick-up for one organisation: finds its connection to the CRM, reads it and makes the work orders |
| pickup.ts | one pick-up for one organisation |
| places-handler.ts | answers GET /api/outcomes?places=<letters> with place suggestions for the Area pickers (DECISIONS 274) |
| privileges-handler.ts | the server side of roles and their privileges (DECISIONS 428, 430) |
| record-tables.ts | the pure rules for keeping records in their own tables (DECISIONS 237) |
| report-cookie.ts | the small signed cookie that remembers, for an hour, that a donor got into a report (DECISIONS 355) |
| report-handler.ts | the public report page (DECISIONS 355) |
| roles.ts | the example roles OUTCOMES knows how to test with, and which OUTCOMES permissions each holds (DECISIONS 91) |
| sample-logins.ts | the sample people of a sandbox (DECISIONS 419): one sign-in for each sample partner, and an administrator, an approver and a viewer for each sample funder,... |
| secret-box.ts | locks and unlocks a small secret (an organisation's CRM key) so it can be kept in the database without being readable there (DECISIONS 468) |
| session-renew.ts | keeps a working person signed in (DECISIONS 413) |
| shared-crm.ts | the shared CRM connection (DECISIONS 502) |
| signin-handler.ts | POST /api/owner-login (DECISIONS 250, 333, 334), the one address for signing in and for the accounts (the host allows only 12 functions) |
| store.ts | the storage interface OUTCOMES needs from any database, and an in-memory version for tests and for a demo with no database |
| super-funder.ts | gives a funder its own organisation, from the funder's profile (DECISIONS 503) |
| super-handler.ts | the server side of super partners (DECISIONS 436, 437) |
| world-handler.ts | makes a test world from the platform console (DECISIONS 438): a funding sandbox filled with the sample data and scenario (gifts, partners, funders and... |
<!-- files:end -->

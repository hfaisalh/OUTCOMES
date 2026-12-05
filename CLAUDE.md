# CLAUDE.md

Read this first, every session. Then read `docs/DECISIONS.md`, `docs/DATA-SOURCES.md` and `docs/ROADMAP.md`.

## What OUTCOMES is

**Name (DECISIONS 525):** the product is called **AMAL Platform** (Accountable Management of the Aid Lifecycle) in everything a user reads (screens, messages, the tester guide, `docs/knowledge/`). OUTCOMES is the working name of the code: the repository, code comments and developer documents keep it. New screen text says AMAL Platform, never OUTCOMES.

A fulfilment and donor-feedback system for **Minhaj Welfare Foundation (MWF)**.

- MWF takes donations through many touchpoints. They all land in **Salesforce** (the CRM, the source of truth).
- Some donations are for projects that need **feedback reports** back to the donor (orphan sponsorship, Hifz, water pumps, houses, and so on).
- OUTCOMES takes those transactions as **instruction tokens** ("deliver this, report back to this donor"), routes each to its project framework, tracks delivery, and produces the feedback.
- It does **not** manage money. Finance stays in Salesforce and QuickBooks.
- It is built to become a **module inside the existing CRM** later. Developers will take it over, so clarity matters more than cleverness.

## White-label and standalone

OUTCOMES is built so other organisations can use it, standalone or inside a CRM (DECISIONS 23 to 26). Every record, setup and setting belongs to an organisation. Source-specific names go in a preset, never in the core. Roles are configuration (DECISIONS 25). Login comes from the CRM where there is one (DECISIONS 24).

## Who you are working with

Faisal (MWF). Not a developer. Prefers:

- **Small steps.** One module at a time. Confirm before moving to the next.
- **Direct and concise** answers. Short lists, tables where they help.
- **Never use the em dash character** in anything you write (code comments and docs included). Use commas, colons or brackets.
- Drag and drop interfaces wherever matching or sorting is involved. Auto-suggest first, user drags to correct.

## Coding standards (required)

The code will be handed to MWF developers. Every change must follow these:

1. **One folder per module** (`modules/<nn>-<name>/`), each with a `README.md`: purpose, inputs, outputs, decisions, how to test.
2. **Every file starts with a header comment**: what it does, who calls it, what it depends on.
3. **Plain-English comments** on each section and on every business rule, e.g. `// Rule: gifts booked to a centre report to the centre.`
4. **Business rules live in pure functions** (no database, no UI) so they can be ported to Salesforce (Apex) or another stack.
5. **Tests double as examples.** Use invented sample data only (see `samples/`). Never commit real donor data.
6. **Decisions go in `docs/DECISIONS.md`** with date and reason. Field meanings go in `docs/DATA-DICTIONARY.md`.
7. Names: use the generic terms in the core (Transaction, Line, Supporter, Fund, Outcome, Group, Commitment; see `docs/DATA-DICTIONARY.md`). Salesforce and MWF terms (Designation, Outcome Activity, Gift Commitment, Donor, Centre) live only in the Salesforce preset and in MWF's own wording (DECISIONS 26).
8. Small commits with clear messages. Run tests before every push.
9. **One file, one subject, easy to find.** A file is named for what it holds and a new action, rule or screen is its own file, never another block in an existing one. Every file has a header, and every file is listed in its folder's README (the Files table; after adding, renaming or removing a file run `npm run readmes`). 300 lines is an alarm, not a target: `modules/21-standards/structure.test.ts` fails on a bigger file unless it is listed there with its size. Update `docs/ROADMAP.md` in the same commit as each piece of work.
10. **Keep the testing checklist current.** A sandbox carries a testing checklist (`modules/35-testing/`, DECISIONS 510). When a piece of work changes what a check tests, change that check's words or raise its `rev`, and set its `since`, in the same commit; add a check for anything new; delete one that is no longer true. Where the sample data has to show the new work, update the sample too (DECISIONS 509).

## Privacy

- Donor contact details stay in Salesforce. OUTCOMES stores the CRM donor ID and a display name only.
- Child (beneficiary) data is sensitive: role-based access, institute staff never see donor contact details.
- Uploaded files are parsed in the browser where possible. Only setups and needed records are saved.

## Stack (provisional, confirm with MWF developers)

- Open question: will the developers rebuild inside Salesforce (Apex / Lightning) or run OUTCOMES alongside it via the Salesforce API? Until answered, keep logic portable (pure TypeScript functions with tests) and the UI thin.
- Earlier prototype (for reference only, do not copy blindly): `github.com/hfaisalh/mwf-impact-tracker`. Next.js + Supabase + Vercel. Its `packages/core/src/imports/mapping.ts` is the most recent and closest to the new design.

## Where we are

See `docs/ROADMAP.md`. The data sources, CRM connector, work orders, projects and partners, the Beneficiary register, Assignment (with batches), Confirmation, Allocate, Progress (phases, review, report, complete, feedback, and closing a batch), Gifts, Outcomes and Beneficiaries are all built, and the database and batch audit are connected and in use. Proposals (B2B funding: funders, price lists, amendments, payment terms that release work orders) are built, with a sign-in for funders and partners whose people have roles of their type, managed by their own administrators (DECISIONS 414 to 421); an organisation can fund a super partner, a partner that runs its own organisation and receives gifts by handover (DECISIONS 436, `modules/31-super-partners`); the platform console has a dashboard across organisations (DECISIONS 423) and a Privileges tab where each role's privileges are set; an organisation's administrator sets and adds roles for their own organisation on the Roles tab of Users, one person can have their own exceptions in their Access panel, and the work is in seven areas each set to None, View, Edit or Delete (DECISIONS 428, 430, 431, 433, 435, `modules/30-privileges`). The demo and the live app are on Vercel (DECISIONS 37, 38). Lists share one set of tools (sort, filter by value, columns, tiles, one drop-down panel), and every window shares one look and motion. The saved setup is versioned, every save is logged, and the register, enrolments, assignments, placements, confirmations and progress are rows in their own tables (DECISIONS 235 to 237, `docs/DATABASE-REVIEW.md`). OUTCOMES stores its own data, so it runs with no CRM, fed by uploaded CSV files. A rehearsal organisation (MWF Rehearsal) holds real CRM and Salesforce gifts; read `docs/CODE-MAP.md`, `docs/SALESFORCE-LEARNINGS.md` and `docs/DATA-AUDIT-2026-12.md`. An organisation has its own profile (DECISIONS 452); only the Administrator is a fixed role, the work is in eight areas, and a role can be stopped from seeing partner costs (DECISIONS 453 to 457); the Home Set up guide is written for a new organisation and can be completed before the first gift (DECISIONS 450, 451, 456). Next, see `docs/ROADMAP.md`.

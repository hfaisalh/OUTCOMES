# 36 Governance

**Purpose:** what an organisation settles before it funds or is funded (DECISIONS 515), kept once as standing records and called wherever they are asked for:

- the **standing profile**: identity, people, contacts by purpose, finance, documents and policies held, declarations, and its own scored governance assessment. Confirmed as current for 12 months;
- the **protocol**: who may sign, and how many signatures a decision needs by its amount;
- the **due diligence library**: one file for each partner, funder or other organisation: what was received, screening, bank check, the same assessment, a decision with conditions and an end date;
- a **board mandate**: one decision to spend, checked and signed as the protocol asks;
- a **call for proposal**: drafted from an approved mandate with what is already known called in, checked against it, issued and frozen.

**Words:** every form is a *template* (sections of fields and lists, `forms.ts`), so a field is named once and can be called from one form into another.

**Inputs:** the requests `gov-*`, applied by `applyGovernanceAction` in `actions.ts`.

**Outputs:** the organisation's `Governance` records (saved with its setup as `config.governance`), a line for the screen, and the id of anything just made.

**Decisions:** DECISIONS 515.
- No bank account number is kept. The profile says a bank letter is held; a file says the account was verified, by whom and how.
- A higher assessment score is always better (Yes earns the points, Unable to say half).
- A change to a confirmed profile, or to a decided file, takes the confirmation or decision away.
- A mandate is frozen once sent for signature; only a named signatory signs, once; the number needed is fixed when it is sent.
- A call can never ask for more than its mandate allows.

**Not built yet:** sending a profile to another organisation on OUTCOMES; sending a call to the invited organisations and receiving proposals; files attached to a record; the steps after a call (see `docs/FUNDER-FUNDEE-JOURNEY.md`).

**How to test:** `npx vitest run modules/36-governance`. The tests use the invented sample in `sample.ts` only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | every request of the Governance screens (gov-*), applied by one pure function so the server and the tests behave the same (DECISIONS 515) |
| assessment.ts | the scored assessment of an organisation's governance (DECISIONS 515): five pillars (leadership, finance, safeguarding, programme quality, compliance), each... |
| calls-template.ts | the template of a call for proposal (DECISIONS 515): the brief, the benefits to cost, the budget rules, the timeline, the payment terms, the reports wanted,... |
| calls.ts | a call for proposal (DECISIONS 515): drafted from an approved board mandate, with what the standing profile and the mandate already hold called into it,... |
| files.ts | the due diligence library (DECISIONS 515): one file for each organisation this one deals with (a partner, a funder, or another) |
| forms.ts | the one shape every Governance form has (DECISIONS 515): sections of named fields, and lists of rows |
| ladder.ts | where one relationship stands on the ladder agreed in DECISIONS 516: MoU, due diligence, then work under a funding agreement |
| mandates.ts | a board mandate (DECISIONS 515): the board's decision to spend an amount on named benefits in a country, written once, checked, and signed by as many... |
| mou-template.ts | the template of a memorandum of understanding (DECISIONS 516, 517): who it is between, whose terms it is on, how long it stands, and its clauses, each with... |
| mous.ts | a memorandum of understanding between this organisation and another (DECISIONS 516, 517): written as a form, signed on our side as the protocol asks,... |
| profile.ts | the standing profile of an organisation (DECISIONS 515): its identity, people, contacts, finance, documents, policies, declarations and its own governance... |
| protocol.ts | the governance protocol of an organisation (DECISIONS 515): who may sign, and how many signatures a decision needs by its amount |
| sample.ts | invented Governance records for a sandbox and for the tests (DECISIONS 515): a complete, confirmed profile; a protocol with two signatories; one approved... |
| templates.ts | the form templates of Governance, as data (DECISIONS 515): the standing profile of an organisation, its governance protocol (who signs what), a due... |
| todo.ts | what in Governance needs a person today (DECISIONS 515): a profile that was started and is not confirmed, or is due or lapsed; due diligence files that are... |
| types.ts | the records Governance keeps for one organisation (DECISIONS 515): its own standing profile, its governance protocol, the due diligence files it holds on... |
<!-- files:end -->

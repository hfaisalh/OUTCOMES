# 19 Agreements

**Purpose:** the agreements library of a partner (DECISIONS 343). A rate for each benefit, from a date. A new price is a new agreement. Active only when MWF and the partner have both approved it.

**Inputs:** the requests of the Agreements tab (`agr-create`, `agr-edit`, `agr-send`, `agr-withdraw`, `agr-remove`) and of the partner's screen (`agr-approve`, `agr-decline`), applied by `actions.ts`.

**Outputs:** the library (`Agreements`), the status of each agreement (draft, awaiting the partner, declined, scheduled, active, ended), the rate in force on a date (`rateFor`), and `stampAgreements`, which records the agreement on each assignment.

**Decisions:** DECISIONS 343. Nothing is edited once approved. The partner's open agreement ends the day before a new one starts. A partner sees only its own agreements and never a draft. The rates kept on a partner before this module are carried over as an agreement already approved by both sides.

**How to test:** `npx vitest run modules/19-agreements`. The tests use invented partners and rates only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| actions.ts | the requests the agreements screens make, applied by one pure function so the server and the tests behave the same (DECISIONS 343) |
| agreements.ts | the agreements library of a partner (DECISIONS 343) |
<!-- files:end -->

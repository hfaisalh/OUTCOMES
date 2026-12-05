# 41 Project reports

**Purpose:** the two reports a projects team writes most (DECISIONS 532), built from what is already recorded so nobody types them. The **period report** (PPR) is one month of a project: work received, how the work stands, what was distributed and where, the updates and what is waited for. The **completion report** (PCR) closes a project: planned against actual dates, everything delivered, the money approved against the actual cost, the evidence, and anything still open.

**Inputs:** a project with its dates, its work orders (with whether each is delivered and complete), its distributions, its diary and its approved Source orders; a month for the period report; the actual cost a person typed for the completion report (`pcr-save`).

**Outputs:** a `Report` (title and sections of facts, tables and lines) that the screen draws and `reportText` turns into plain text for copying; the saved actual costs (`config.completions`).

**Decisions:** DECISIONS 532.
- A report is built, never typed, except the actual cost of a completion report.
- "To date" in a period report means to the end of that period, so a past month always reads the same.
- Money is for reference and is never added across currencies.
- No beneficiary is named.

**How to test:** `npx vitest run modules/41-project-reports`. Invented names only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| completion-report.ts | the completion report of a project (a PCR, DECISIONS 532): its planned and actual dates and how it ended, everything delivered, the money approved against... |
| period-report.ts | the period report of a project (a PPR, DECISIONS 532): for one month, the work that came in, how the work stands, what was distributed and where, the... |
| report.ts | the shape every project report shares (DECISIONS 532): a title, and sections of facts, tables and lines |
<!-- files:end -->

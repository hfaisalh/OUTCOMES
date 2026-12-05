# 40 Distributions

**Purpose:** the distribution record of a project (DECISIONS 532). A distribution is one event at one place on one day: who led it, how many people or households it reached, and how many of each thing were given (food packs, meals, blankets, patients seen). The events add up by item, by place and for a period, which is what a period report and a completion report are filled from.

**Inputs:** the requests `dst-add` and `dst-remove`, applied by `applyDistributionAction`, with the ids of the projects that exist.

**Outputs:** the saved events (`config.distributions`), and the totals (`totalsOf`, `inPeriod`).

**Decisions:** DECISIONS 532.
- Counts only: no beneficiary is named in a distribution.
- An event may be dated earlier than the day it is typed, never later.
- The same thing typed with other capitals or spaces adds up as one item.
- Removing an event needs the Delete level.

**How to test:** `npx vitest run modules/40-distributions`. Invented places only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| distributions.ts | the distribution record of a project (DECISIONS 532): one event at one place on one day, with who led it, how many people or households it reached, and how... |
<!-- files:end -->

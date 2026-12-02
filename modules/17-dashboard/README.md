# 17 Dashboard

**Purpose:** the numbers behind the Dashboard (DECISIONS 301, 304, 311, 316): how far each gift has travelled from "paid" to "complete", how old it is against the time its benefit has, and how that changed month by month.

**Inputs:** counts and dates the screens already hold. `facts.ts` takes the journey counts, `age.ts` takes each gift's dates and the days its benefit has, `trends.ts` takes each gift's dates for every step. The screens in `app/dashboard/` gather them.

**Outputs:**
- `facts.ts`: the seven stages (in, assigned, confirmed, allocated, delivered, reviewed, complete) with done, of, late and a percentage, one fulfilment score, and splits (the biggest parts plus "Other").
- `age.ts`: a count for each stage and age band, for the age against stage scatter.
- `trends.ts`: one point per month (the state at month end and what happened in the month), the median days between steps, and a short list of what improved.

**Decisions:**
- A stage with nothing to measure says "no data yet" and is left out of the score. It is never shown as zero.
- Late is advice only. Nothing moves by itself.
- The score of an old month never changes when later months do.
- A speed is the median, so one very slow gift does not hide a good month.

**Code:** pure functions with no database and no screen, so they can be ported to another stack (CLAUDE.md rule 4).

**How to test:** `npx vitest run modules/17-dashboard`. The tests use invented gifts only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| age.ts | the "age against stage" measure of the Dashboard (DECISIONS 311, reworked in 316) |
| facts.ts | the numbers behind the Dashboard (DECISIONS 301), worked out from counts the screens already hold: the journey of a gift from "in" to "complete" with how... |
| flow.ts | the numbers behind the river chart (DECISIONS 406, phases from DECISIONS 434): how gifts to fulfil flow through any number of columns, each gift with one... |
| orders-pick.ts | finds the gifts behind one part of the "Orders won each month" chart (DECISIONS 412): one month's bar, or one benefit in the legend, for the switches that... |
| orders.ts | tells orders won from payments that merely arrive on orders already held, and sums up how the last month compares (DECISIONS 409) |
| phases.ts | the five phases a gift flows through on the river chart (DECISIONS 434): Gift, Benefit, Assigned, Delivered and Complete |
| trends.ts | the monthly trends behind the Dashboard (DECISIONS 304): how the journey of a gift looked at the end of each month, how fast each step was taken, and what... |
<!-- files:end -->

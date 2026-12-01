# Module 9: Allocation (the Allocate page)

## Purpose
Once a gift has a partner (Assignment, module 8), it is allocated (DECISIONS 175, 252, 253). Where the beneficiary comes first (sponsorship), the gift supports a beneficiary who still needs funding: an approved beneficiary enrolled in a cluster of the project for the benefit (module 7). Where the gift comes first (a pump, a camp) or the type has no beneficiary (a mosque), the gift creates an outcome.

## Inputs
Assignments (which partner each gift has), the enrolments (the places), the beneficiary register, projects and their partners, workflows (the units that make one whole beneficiary), and each item's type (who comes first, who receives).

## Outputs
- Placements: one record per assigned gift, a place filled or an outcome created, kept apart from the gifts so they can be reset.
- For every gift not placed yet, a suggestion: the place it would fill, or why none, with every place considered and whether the gift fits.

## Rules
- A place is an active enrolment, without a role, of an active beneficiary (a person must be Ready), for the gift's benefit. Its capacity is the units that make one whole beneficiary in the gift's workflow.
- A gift with a project fills that project's places only. A gift with no project goes to a project that offers the benefit and has the assigned partner among its partners.
- The assigned partner's own children first, then the lowest fill, then the earliest enrolled. A gift goes whole into one place when it fits, else it is spread over several (DECISIONS 181, 183).
- A gift-first type, or one with no beneficiary, creates an outcome (OUT-0001, never reused) and needs no place.
- A gift with no place waits with the reason. A person can choose another open place, or take a placement back.

## History (DECISIONS 186)
Nothing is deleted. A placement has a start and, when it ends, an end day and a reason (plan paused, cancelled or completed; child left; moved; taken back). It frees the child's place and stays as history. Each run first ends the placements of a parked plan and of a child who has left. A plan that runs again is offered its previous child if still free, else a new place. `history.ts` builds the rows for a gift and for a place; `app/gifts/history-window.ts` shows them in pop-ups.

## Not built yet
- Month by month on these records, releasing a place when a plan stops paying (the 15 day grace and approval), the gift's stage showing Allocated on the Gifts list, and the Partners page counting these records.

## Files
| File | What it does |
|---|---|
| `allocation.ts` | The rules as pure functions (places, suggest, run, place by a person, unplace, fills) and `applyPlacementAction`, used by the server and the demo |
| `allocation.test.ts` | Tests and examples on invented gifts, children and projects |
| `history.ts` | The allocation history as pure functions: every child a gift has held, every gift that has sponsored a child, and the counts |
| `history.test.ts` | Tests and examples |

The screen is `app/allocation/allocate-page.ts`. Placements are saved on the organisation's setup as `placements`.

## How to test
`npm test`. To try it: load the sample setup, give two sponsorship items a workflow, assign the gifts (Assignment, Confirm all suggestions), open Allocate, press Place automatically, and read which child each gift filled. Reset placements clears it.

## Names (DECISIONS 253)
This module was called Placement. People and code now use the same words, so a developer is never lost between the screen and the code.

| Screen says | Code says | Was |
|---|---|---|
| Allocate (page), Allocated, Not allocated yet | `modules/09-allocation`, `Allocation`, `Allocations`, `allocations` (saved list and table) | Placement, placements |
| Allocate automatically | request `alc-run` (also `alc-set`, `alc-undo`, `alc-reset`, `alc-stock-add`, `alc-stock-remove`), `data-alc` | `plc-*`, `data-plc` |
| Take the allocation back | `unallocate` | `unplace` |
| a beneficiary is funded | `kind: "beneficiary"` (or `"outcome"`) | `kind: "place"` |
| "The beneficiary left" | end reason `beneficiary-left` | `child-left` |
| (older, being retired) a gift allocated to an outcome | `OutcomeAllocation`, `outcomeAllocations` | Allocation, allocations |

"place" is used only for a **location** (a cluster's location, a beneficiary's place of birth).


## Missed payments (DECISIONS 339)

`missed-payment.ts` holds the rule: how far behind a recurring gift is, the Release approvals list, release and Keep waiting, and the reminder text a report carries while the sponsor is behind. The server actions are `rel-approve` and `rel-wait` (permission `outcomes.approve_release`). The Release approvals tab on Allocate is `app/allocation/release-approvals.ts`. Test: `missed-payment.test.ts` (the rule), the allocation test (a gift too far behind asks for no place, then takes its released place back once paid) and `handlers.test.ts` (the server).

## Renewals and a beneficiary who ends (DECISIONS 340)

`lifecycle.ts` holds the rules: a completed plan's beneficiary is kept for the same sponsor and benefit for the renewal days (setting `renewalDays`, action `set-renewal`), and a gift whose beneficiary ended waits for a person when the benefit's type says so. Tests: `lifecycle.test.ts`, and the allocation test (renewal takes the child back, others cannot take it, free after the days, needs-person).

## Several gifts funding one outcome (DECISIONS 341)

`pooling.ts` finds the open outcome a gift smaller than a whole outcome should join (same benefit, project and partner, the fullest first) and says when it is funded. A project can switch it off (`noShare`, the "Gifts share an outcome" switch in the project window). `outcomeRows` in `modules/10-outcome-records` groups allocations by reference, so a shared outcome is one row. Tests: `pooling.test.ts`, the allocation test, `outcome-records.test.ts`.

## A shared outcome is one piece of work (DECISIONS 342)

`shared-work.ts` works out which outcomes are shared work, when each started (the day it was funded) and its lead gift. Progress reads it through `shared` on the progress context, so a collecting outcome has no steps, a step is recorded once under the lead, and every gift of the outcome shows it. Test: `shared-work.test.ts`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| allocation.ts |  |
| end-reasons.ts | says why an allocation ends (DECISIONS 186, 373): the words for each reason, which reasons let a plan have its previous child back, and the rule that ends a... |
| history.ts | the allocation history (DECISIONS 186) |
| lifecycle.ts | the sponsorship lifecycle rules that sit around Allocate (DECISIONS 340): a renewal keeps its beneficiary, and a beneficiary who ends is handled the way the... |
| missed-payment.ts | the rule for a sponsor whose payment has not arrived (DECISIONS 74, 339) |
| order.ts | the order in which a gift looks for a place, as settings an organisation can change (DECISIONS 293) |
| pooling.ts | several gifts funding one outcome (DECISIONS 341) |
| received.ts | adds up what one institute has received (DECISIONS 375): for each benefit and delivering partner, the people enrolled, the outcomes delivered there, the... |
| shared-work.ts | a shared outcome is ONE piece of work (DECISIONS 342) |
| stalled.ts | finds the stalled gifts: recurring plans whose payment is late by more than the grace days (DECISIONS 394, 399) |
| stock.ts | parked outcomes (DECISIONS 209), also called stock |
<!-- files:end -->

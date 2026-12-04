# Module 7: Beneficiary register

## Purpose
The people and households that receive what a gift delivers (DECISIONS 163). One record per person or household, with one permanent ID and a duplicate check, so the same child is never entered twice, even when sponsored in several projects.

A beneficiary is a recipient only. What is delivered (a house, a pump, a tent, a food drive, a medical camp, a mosque, a child's sponsorship) is an **outcome**, placed in a cluster of a project. A beneficiary is enrolled in an outcome. A community outcome such as a mosque has no beneficiary.

## Inputs
What a person types in the Beneficiaries window: a name, and for a person a date of birth, gender, guardian and area, for a household an area, the persons in it or a size.

## Outputs
- The register: records with an ID (`PRS-0001`, `HH-0001`), kind, status and details, and a counter per prefix so a number is never used twice.
- A duplicate answer for any new or changed record: an exact match (refused), a possible match (refused until a person says it is different), or none.

## Rules
- Two kinds: person and household. Pumps, houses and the like are outcomes, not beneficiaries.
- The same name and date of birth is the same person. A household is the same name and area. Names are compared ignoring case, punctuation and extra spaces.
- The same name with another or missing date of birth is a possible match, saved only after a person ticks that it is a different one.
- A person who is in a household cannot be removed until taken out. A record that is enrolled cannot be removed (make it inactive). IDs are never reused.
- A person also holds what an admission needs (DECISIONS 164): place of birth, national ID or B-form number (the same number is the same person), which parent has died, the guardian and relation, and the admission decision with its reason. A record can name the partner that gave it and the partner's own ID.
- Contact details are not held (they stay in the CRM). Child data is sensitive, so health records, fingerprints, documents and the adverse conditions list wait for the partner portal and a restricted role.

## Enrolment (DECISIONS 167)
A beneficiary is enrolled in a cluster of a project for a benefit, in a role if the cluster lists one. The type of the benefit (set on the Benefits page: who receives, who comes first) decides who it takes and whether approval comes first. Capacity is the master cluster's total. A role holder does not use up a place. A beneficiary or cluster that is enrolled cannot be removed.

## The list is the month by month view (DECISIONS 190)

The Beneficiaries page shows one row per active enrolment with a pie per month (a slice per unit of the whole beneficiary, coloured paid, expected, missed or nothing expected). The rule is `implementation.ts` (pure). Test: `npx vitest run modules/07-beneficiaries app/beneficiaries/register-page.test.ts`.

## Not built yet
- A Beneficiary import for real data (read in the browser, mapped, duplicate checked, previewed, into a local or private environment only), the open places that Allocation fills, Assignment, and Allocation rewired onto them (DECISIONS 165).
- The partner portal: partners share updates and prerequisites there, and it becomes the beneficiary's profile lifecycle (DECISIONS 164). Siblings and parents as linked persons.
- Role based access (for now anyone who can view work orders sees the register), importing a list, merging two records found to be the same.

## Files
| File | What it does |
|---|---|
| `beneficiaries.ts` | The rules as pure functions (add, change, remove, duplicate check, filter, age) and `applyBeneficiaryAction`, which the server and the demo both use |
| `beneficiaries.test.ts` | Tests and examples on invented people |
| `waiting.ts` | The pool and the waiting list (DECISIONS 246): automatic admission by completeness, the waiting list of a project (first in first out), enrolling the next in line when there is room (`settlePool`), and where a person stands (`standingOf`). Pure |
| `enrolments.ts` | Enrolment rules as pure functions (enrol, end, move, capacity, who a type allows) and `applyEnrolmentAction`, used by the server and the demo |
| `enrolments.test.ts` | Tests and examples: an orphan home with classes, a water project |
| `sample-setup.ts` | Loads and removes the invented sample setup (partners, projects, clusters, beneficiaries, enrolments) as pure functions (DECISIONS 168) |
| `sample-setup.test.ts` | Tests and examples |

The sample setup is loaded from the Organisation settings page (DECISIONS 168, 169). It covers every scenario the workflow must place (a partner with little room, a lapsed one, a full home, a closed home, a university three levels deep, every admission decision, a possible duplicate, an inactive child, one waiting) and attaches to a real project when one carries the items. Real children's data is never loaded this way.

The screens are `app/beneficiaries/register-page.ts` (the table and filters), `app/beneficiaries/register-form.ts` (the window) and `app/projects/cluster-people.ts` (the Beneficiaries tab of a cluster). Saved on the organisation's setup as `beneficiaries`.

## How to test
`npm test`. To try it: open Beneficiaries, New person (a name and date of birth), Save. Add the same name and date again and see it refused with the ID. Add the same name with another date and see the possible match tick box. New household, tick the person, Save.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| beneficiaries.ts |  |
| enrolments.ts | enrolment (DECISIONS 167) |
| erasure.ts | the two rules for a child's data on its own (DECISIONS 240): take a copy of everything OUTCOMES holds about one beneficiary, and erase it for good |
| implementation.ts | builds the "implementation of gifts" view of the Beneficiaries list (DECISIONS 190) |
| kept.ts | removing a beneficiary without losing them (DECISIONS 508) |
| project-stats.ts | the figures of one project for the Projects list (DECISIONS 245): the people enrolled in it, its clusters, the capacity of its top clusters and how many are... |
| sample-kept.ts | gives a sandbox's sample one removed record (DECISIONS 508), so the "Removed records" card, opening with a reason and putting back can be tried without... |
| sample-scenario.ts | the sample scenario (DECISIONS 329): on top of the sample world's gifts and the sample setup, it makes the records of a working organisation, dated back... |
| sample-setup.ts |  |
| sample-world.ts | makes the invented "sample world" (DECISIONS 329, 374): three tables shaped like the CRM Export Centre files (donation lines, catalogue, recurring plans),... |
| waiting.ts | the pool and the waiting list (DECISIONS 246) |
<!-- files:end -->

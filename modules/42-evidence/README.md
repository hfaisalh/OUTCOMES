# 42 Evidence checklist

**Purpose:** the evidence checklist of a project (DECISIONS 534). A projects team collects the same set for every piece of work: photos, videos, bills, proposal, budget, report, handover letter. For each, the project says whether it is in, still owed, or not needed here. What is owed is the team's "pending deliverables".

**Inputs:** the request `evd-set { projectId, kind, state }`, applied by `setEvidence`, with the ids of the projects that exist.

**Outputs:** the saved marks (`config.evidence`), and `evidenceOf` (what is in, owed and not needed, with one line of words) for the Reports tab and the completion report.

**Decisions:** DECISIONS 534. One set for every project; everything starts owed; a mark records who and when.

**How to test:** `npx vitest run modules/42-evidence`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| evidence.ts | the evidence checklist of a project (DECISIONS 534): the set of things a projects team collects for every piece of work (photos, videos, bills, proposal,... |
<!-- files:end -->

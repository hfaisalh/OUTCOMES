# 35 Testing checklist

**Purpose.** A sandbox carries its own testing checklist (DECISIONS 510): every check to try, grouped by the menu and in the order the work depends on. A person marks each check Works or Problem. When a check is changed because what it tests was changed, its mark is cleared and it asks to be checked again.

**Inputs.** The list of checks (in code), and the organisation's saved marks.

**Outputs.** Where each check stands (to check, works, problem, changed so check again), the progress, and the problems as text to copy.

**Keeping it current (required).** When a piece of work changes what a check tests, in the same commit: change the check's words, or raise its `rev` by one, and set `since` to the day. Add a check for anything new. Delete a check that is no longer true. Never change or reuse an id.

**Decisions.** 510. Marks are kept in a sandbox only. The page is behind the Settings gear, and is shown in a sandbox only.

**Privacy.** Marks hold the tester's display name, the time and their note. Tell testers to write no real person's details in a note.

**How to test.** `npx vitest run modules/35-testing`

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| all-checks.ts | the whole testing checklist in its order (DECISIONS 510): the groups of checks-setup.ts, then those of checks-work.ts |
| checks-governance.ts | the checks of Governance for the testing checklist (DECISIONS 510, 515): the standing profile and its assessment, the protocol, a board mandate from draft... |
| checks-setup.ts | the first half of the testing checklist (DECISIONS 510): getting a sandbox ready, then the set-up and the records the work depends on (Organisation, Data,... |
| checks-work.ts | the second half of the testing checklist (DECISIONS 510): the work itself and everyone who takes part in it (Assignment to Progress, Communications, Users,... |
| checks.ts | the rules of the testing checklist a sandbox carries (DECISIONS 510) |
<!-- files:end -->

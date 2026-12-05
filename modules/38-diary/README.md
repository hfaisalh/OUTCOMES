# 38 Diary

**Purpose:** the updates diary of a project, and how a project stands against its own dates (DECISIONS 530). It gives a projects team the habits it already has in a spreadsheet: a dated note of what happened, a link to what was produced, a record of what is blocked and who is waited for, and "on time" or "late" in plain words.

**Built so far:** the diary on a project (add, end a wait, remove), the "waiting for" list across projects, and the standing of a project (In progress, Running late, Completed on time, Completed late, Completed, No dates). **Not built yet:** the diary on a batch and on an outcome; a photo on an update (it waits for project folders in the document store).

**Inputs:** the requests `dry-add`, `dry-done` and `dry-remove`; a project's `start`, `plannedEnd` and `actualEnd` (saved with the project, `modules/06-projects/gift-projects.ts`); today's date.

**Outputs:** the saved diary (`config.diary`), a message in words, the waiting list, and a standing.

**Decisions:** DECISIONS 529 (why), 530 (what).
- An update is kept as typed, in any language.
- An update is about a day, which may be earlier than the day it is typed, never later.
- A wait stays open until a person ends it. The day it ended is kept, so the wait can be measured.
- A project is Running late from the day after its planned end, while it is still open.
- A project with no planned end is a standing programme: never late, never on time.
- Removing an update needs the Delete level. Ending a wait is an ordinary edit.

**How to test:** `npx vitest run modules/38-diary`. Invented projects only.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| diary.ts | the updates diary of a project (DECISIONS 530): dated notes, newest first, each with an optional link and an optional "blocked, waiting for" |
| standing.ts | says how a project stands against its own dates, in the words a projects team already uses (DECISIONS 530): In progress, Running late, Completed on time,... |
<!-- files:end -->

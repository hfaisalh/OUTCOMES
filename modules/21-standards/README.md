# 21 Standards

**Purpose:** checks that keep the code easy to find your way around as it grows (CLAUDE.md rule 9).

**Inputs:** the source files under `app/`, `modules/` and `api/`, and the README in each folder.

**Outputs:** a failing test when the convention is broken.

**Decisions (29/11/26):** the convention is one subject per file, named for what it holds, with the folder's README listing every file. A hard line limit was dropped because length does not tell you whether a file is well organised. 300 lines stays as an alarm only: a bigger file fails the test unless it is listed in `structure.test.ts` with its size, and a listed file may only get smaller.

**Rules the test checks:**
- every file starts with a header comment that says what it does;
- every file appears in its folder's README Files table;
- no file is over 300 lines unless listed.

**After adding, renaming or removing a file:** run `npm run readmes`. It rewrites the Files tables from each file's header and touches nothing else in a README.

**How to test:** `npx vitest run modules/21-standards`.

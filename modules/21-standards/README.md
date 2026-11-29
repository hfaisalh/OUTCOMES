# 21 Standards

**Purpose:** checks that keep the code handover-ready as it grows.

**Inputs:** the source files under `app/`, `modules/` and `api/`.

**Outputs:** a failing test when a file is too big.

**Decisions:** every source file stays under 200 lines. Files that were over when the guard was added (29/11/26) are listed in `file-size.test.ts` with the size they had and may only shrink. When one is split under 200 lines, its line is deleted from the list. A new action is its own small file, registered in a table, never another block in a big function.

**How to test:** `npx vitest run modules/21-standards`.

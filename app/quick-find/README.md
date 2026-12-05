# Quick find (screens)

**Purpose:** one box that takes a person to any page they may open (DECISIONS 539). Press Ctrl and K (Command and K on a Mac), or the magnifier in the top bar, type a few letters and press Enter.

**Inputs:** the menu entries the person may see (`app/menu.ts`), and what the person types.

**Outputs:** a small window listing the matching places. Choosing one opens that page, the same as pressing it in the menu.

**Decisions:** DECISIONS 539. It lists places only, never records, so it shows nothing a person's role does not already show in the menu.

**How to test:** `npx vitest run app/quick-find`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| find.ts | the rule of the quick find (DECISIONS 539): the list of places a person may open, and which of them match what they typed, best first |
| quick-find-events.ts | opens and runs the quick find (DECISIONS 539): Ctrl and K (Command and K on a Mac), or the magnifier in the top bar, opens it; typing narrows the list; the... |
| quick-find-window.ts | draws the quick find (DECISIONS 539): a box to type in and the list of matching places under it |
<!-- files:end -->

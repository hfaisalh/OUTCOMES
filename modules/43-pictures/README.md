# 43 Pictures

**Purpose:** the rules of the small round pictures (DECISIONS 535): a person's profile photo and an organisation's mark, which is its logo made small and square. A circle with no picture shows initials on a colour worked out from the name.

**Inputs:** a picture as a data URL, or a name.

**Outputs:** the checked picture or an error in words (`cleanPicture`); the initials and the colour number for a name (`initialsOf`, `toneOf`).

**Decisions:** DECISIONS 535. The browser makes a picture small (128 pixels square) before sending it; the server only checks its kind and size. A profile photo is seen only by people signed in to the same organisation.

**How to test:** `npx vitest run modules/43-pictures`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| picture.ts | the rules of the small round pictures (DECISIONS 535): a person's profile photo and an organisation's mark (its logo, made small and square) |
<!-- files:end -->

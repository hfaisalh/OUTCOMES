# Account (screens)

**Purpose:** what a person does to their own account from the account menu (DECISIONS 535): today, the Profile photo window.

**Inputs:** the signed-in person (`state.me`) and a picture chosen in the browser.

**Outputs:** the window's HTML; the request `photo-set` on `/api/owner-login`.

**Decisions:** DECISIONS 535. The picture is made small and square in the browser and is not sent until Save.

**How to test:** `npx vitest run app/account`.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| photo-events.ts | opens the Profile photo window from the account menu and handles it (DECISIONS 535): choose a picture, remove it, save |
| photo-window.ts | the small window where a person chooses, changes or removes their own profile photo (DECISIONS 535) |
<!-- files:end -->

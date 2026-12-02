# 32 Organisation profile

**Purpose.** An organisation's own profile (DECISIONS 452): the name people know it by, its legal name and registration number, its country and main currency, a logo, and its donor care contact. It is the first step of setting up a new organisation.

**Inputs.** What a person typed on the Profile card of the Organisation page, and the saved profile (for the logo).

**Outputs.** The cleaned name and profile to save, or one error in plain words. A list of the needed details still missing.

**Decisions.** 452. The name, country and main currency are needed; the rest is optional. The logo is a small picture kept with the settings until file storage is built.

**Privacy.** Only the organisation's public details. No person's own contact details.

**How to test.** `npx vitest run modules/32-org-profile`

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| profile.ts | an organisation's own profile (DECISIONS 452): the name people know it by, its legal name and registration number, its country and main currency, a logo,... |
<!-- files:end -->

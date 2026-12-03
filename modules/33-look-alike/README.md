# 33 Look-alike names

**Purpose.** Stops the same thing being saved twice under two spellings (DECISIONS 461). When a new name looks like one already saved, the person is asked "is this the same one?" before the record is made. It never blocks: "Save as new" keeps it as a different record.

**Inputs.** The name being saved, the records already saved (id and name), the id of the record being changed (empty for a new one), and, for organisations, the words most of them carry (Foundation, Trust).

**Outputs.** The saved records the name looks like, and one question in plain words starting with "Possible match", or nothing.

**Decisions.** 461. The question is asked for a new record and for a changed name only. An exact copy is left to each record's own save rule, which refuses it. Short labels ("Partner A" and "Partner B", "Home 1" and "Home 2") are different names.

**Where it is used.** Saving a partner and a project (`modules/06-projects/requests.ts`) and a funder (`modules/29-proposals/actions.ts`). The screens show the question with a "Save as new" button (`app/shared/save-as-new.ts`). Beneficiaries have their own, stricter check on name, date of birth and ID number (`modules/07-beneficiaries`).

**To add it to another record.** In that record's request rule, call `possibleMatch(noun, name, saved, selfId)` unless the request says `allowSimilar: true`, and return its message as the error. In the screen, show the answer with `showSaveAnswer`.

**Privacy.** Names of partners, projects and funders only. No person's details.

**How to test.** `npx vitest run modules/33-look-alike`

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| look-alike.ts | says whether a new name looks like one already saved, so a person is asked "is this the same one?" before a second record is made for the same thing... |
<!-- files:end -->

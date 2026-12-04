# 34 Reps

**Purpose.** The rep register (DECISIONS 504). A rep is a person who brings gifts in: a field representative who collects a donor's money, or a call centre rep who enters the order. The register holds each rep the gifts name, with a standing kept ready for the rules that will come later.

**Inputs.** The gift lines read at a pick-up (each may carry `rep_id` and `rep_name`), and the register saved so far.

**Outputs.** The register: contact ID, display name, standing, the day first seen.

**Decisions.** 504. A rep is a contact in the CRM, so a rep enters the register only with a contact ID; a typed name alone is not a rep. Every rep is Trusted. Caution is in the structure but cannot be chosen (`CAUTION_OPEN` is false) until its rules are agreed. A gift with no rep is normal and stays blank.

**Not built.** The rules of Caution (what a cautioned rep's gifts wait for), the rep portal (gifts taken, deposits, a rep's own donors), and the CRM's side: the feed sends no rep yet, so the register is empty until it does.

**Privacy.** The contact ID and a display name only. No phone, email or address.

**How to test.** `npx vitest run modules/34-reps`

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| reps.ts | the rep register (DECISIONS 504) |
<!-- files:end -->

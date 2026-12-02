# 13 Partner portal

**Purpose.** A partner organisation signs in on its own and sees only its own beneficiaries, gifts and outcomes (DECISIONS 249). It feeds the waiting list, accepts or refuses batches and, later, receives the work order details of its own gifts.

**Inputs.** Everything OUTCOMES holds (partners, projects, register, enrolments, assignments, confirmations, progress, placements) and one partner id, taken from the signed session, never from the request.

**Outputs.** The partner's slice: a short profile, the projects it delivers, the beneficiaries it gave, their enrolments, and its own assignments, answers, progress and placements. No donor details, no funding or due diligence, no other partner's records.

**Decisions.** DECISIONS 249 (the journey and this first step), 24 and 32 (sign-in from the CRM), 246 (the waiting list the partner feeds).

**Rules in one place.** `scope.ts` (`partnerSlice`, the permission names). The sign-in side is in `modules/00-platform` (`launch-token.ts` carries the `partner` claim, `http.ts` refuses a partner sign-in at staff endpoints, `partner-handler.ts` answers `GET /api/outcomes` for a partner session).

**Built.** CSV upload of beneficiaries (`import.ts`, DECISIONS 271). The partner screen with the journey strip and the gifts table (DECISIONS 251), the sign-in screen with email and password, test accounts managed on Settings (DECISIONS 250), and a read-only Partner home (`app/portal/partner-home.ts`). The rule and tests; the partner claim and permission; the server guard; a test sign-in at `/api/demo-login?partner=<partner id>` on test servers.

**Not built.** A limit on wrong passwords, households by CSV and a download of the rows not added (one by one, CSV), accept or refuse a batch, work order details for its own gifts, the partner profile with two views, validated locations, partner costs.

**How to test.** `npx vitest run modules/13-partner-portal modules/00-platform/partner-handler.test.ts`. Tests use invented data and double as examples.

<!-- files:start (made by npm run readmes, do not edit between the markers) -->
## Files

| File | What it holds |
|---|---|
| answer.ts | lets a partner answer for itself (DECISIONS 254): accept or refuse one gift, or a whole batch at once, from its own screen |
| dashboard.ts | the figures behind the partner's own dashboard (DECISIONS 327): what the partner has to answer, what is late, what MWF sent back, its quality, and each of... |
| entry.ts | lets a partner add its own beneficiaries and complete their records (DECISIONS 260) |
| gift-details.ts | what a partner may know about a gift assigned to it, so it can decide whether to accept (DECISIONS 259): what the gift is, how big, one-off or recurring,... |
| import.ts | lets a partner add many beneficiaries at once from a CSV file (DECISIONS 271) |
| outcomes.ts | shows a partner how outcomes work for it (DECISIONS 251) |
| partner-access.ts | the roles of a partner's own people (DECISIONS 421): an Administrator (everything, including answering batches and managing the partner's people), a Field... |
| profile.ts | the one partner profile, seen in two ways (DECISIONS 281) |
| scope.ts | the "only their data" rule of the partner portal (DECISIONS 249) |
<!-- files:end -->

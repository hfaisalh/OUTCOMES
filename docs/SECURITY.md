# Security

How OUTCOMES protects its data and its users, what is done, and what is still open. Reviewed 28/11/26 (DECISIONS 291, 295); roles, privileges and areas added 02/12/26 (DECISIONS 428 to 433).

## Principles

1. **Least data.** Donor contact details stay in the CRM. OUTCOMES holds the CRM donor ID and a display name. Beneficiary records hold a name, date of birth, guardian's name and village or district, never an address, health record or document.
2. **Least privilege.** A person gets only what their role allows. A partner reaches one endpoint and sees one slice of the data: its own.
3. **Everything is logged.** Each save is written to the change log with who, what and when. Records are not deleted from history.
4. **Fail closed.** No secret set means the server answers 503. No session means 401. No permission means 403.

## What is in place

| Area | Control | Where |
|---|---|---|
| Sessions | Signed (HMAC), expiring, in an `HttpOnly; Secure; SameSite=Lax` cookie. A launch token from the CRM works once. | `modules/00-platform/launch-token.ts` |
| Sign-in | Test accounts use salted scrypt hashes (never stored or returned in clear); a wrong email and a wrong password give the same answer; an account password is compared in constant time. | `logins.ts`, `handlers.ts` |
| Brute force | 8 wrong tries from one address, or 30 for one email, stop sign-in for 15 minutes. Best effort (memory of the running function). | `guard.ts` |
| Cross-site | A change request carrying an Origin from another host is refused (403), on top of SameSite. | `guard.ts`, `api/_server.ts` |
| Roles and privileges | A role is a set of privileges, each one a permission the server checks. The platform sets the standard roles; an organisation's administrator changes and adds roles for their own organisation; one person can have their own exceptions. The Administrator of each type always holds everything and cannot be changed. A privilege can only be given within its account type, so a partner or funder role can never reach staff data. Every change is logged. | `modules/30-privileges`, `privileges-handler.ts` |
| Areas of the work | Every change belongs to one of seven areas and needs Edit of it, or Delete when it removes a record (403 with the area's name otherwise). A person with no view of Beneficiaries or of Proposals is not sent those records. | `30-privileges/areas.ts`, `http.ts` (`needEdit`), `outcomes-handler.ts` |
| Deleting an organisation | Only from the platform console, by a platform administrator, and only a sandbox: the server refuses a production organisation, `mwf` and the platform's own records, and checks the typed short code. The deletion is logged to the platform's Activity (DECISIONS 440). | `modules/00-platform/org-delete-handler.ts` |
| Between organisations | One organisation reaches another only through an active super partner link (made from a partner's profile, and for an existing organisation accepted by its administrator; watched by the platform administrator), and only as far as the link allows: the super partner reads what was assigned to it (item, units, tribute, project, never a donor) and writes its own answer. A person changes side only to an account with their own email that already exists there, and switching never extends a sign-in. Tested that no donor name or id crosses and that an organisation without the link can do nothing. | `modules/31-super-partners`, `super-handler.ts` |
| Partner isolation | A partner session is refused at every staff endpoint; the partner slice is built by one pure function and tested not to carry another partner's records, rates or costs. | `13-partner-portal/scope.ts`, `http.ts` |
| Browser | Content Security Policy (own scripts only, no inline scripts, own images plus OpenStreetMap tiles, own server for requests, no framing), HSTS, no sniffing, strict referrer policy, camera, microphone, location and payment off. | `vercel.json` |
| Output | Every value put into a page goes through one escaping function; tests feed hostile text through the screens. | `esc` in `app/shared/pages.ts` |
| Input | Every request body is read field by field and checked (lengths, dates, amounts, ids); an unknown action is refused; uploads are capped (500 rows). | the pure rule behind each action |
| Third parties | Only a typed place name leaves for the place search, through our server, cached and limited to 40 a minute per person. The map tiles come from OpenStreetMap. Nothing about a person is sent. | `14-locations`, `places-handler.ts` |
| Dependencies | `npm audit` reports no known vulnerabilities. Few runtime dependencies (a database driver and the map library). | `package.json` |
| Concurrency | Every save checks the version it was read at; a clash is retried on the fresh copy, then refused. | `store.ts`, `http.ts` |

## Open items, in order

1. **A changed role applies at the next sign-in.** A session carries the permissions it was given, and is renewed while the person is active, so a privilege taken away stays until they sign out or are idle for an hour. To end it at once, pause the account (which stops sign-in) and ask them to sign out; a server-side check of the role on each request is not built.
2. **Records of five areas still reach a person with None.** For Gifts, Assignment, Progress, Partners and projects, and Setup, None hides the pages and refuses changes, but the records are still sent to anyone who views any area, because the visible pages need them. Only Beneficiaries and Proposals are withheld on the server.
3. **Database-backed sign-in limit.** The limit is per running function. A second function instance starts at zero. Move the count to the database for a hard guarantee.
2. **Sign-in comes from the CRM.** Everyone signs in with their own email and password, or from the CRM; there is no shared passphrase (DECISIONS 334). Before real use, switch the test sign-in off (`DEMO_LOGIN` unset) and sign in only from the CRM.
3. **Row-level security in the database.** Today the server enforces which organisation and which partner. Postgres row-level security would add a second wall.
4. **Backups and retention.** Agree the backup schedule, how long the change log is kept, and the process for erasing a beneficiary (the erase action exists, DECISIONS 240; the policy around it is the organisation's).
5. **Framing by the CRM.** If OUTCOMES is shown inside the CRM in a frame, change `frame-ancestors` in `vercel.json` to name the CRM.
6. **Penetration test** by a third party before the first live organisation.
7. **Preview deployments share the production database.** On Vercel, `DATABASE_URL` and the `POSTGRES_*` variables are set for the Preview scope too, so a preview deployment of any branch would connect to the live database (the sign-in secrets are Production-only, so such a preview answers 503 and cannot sign anyone in, which is why this has not been a leak). Give the Preview scope its own database (a Neon branch) or remove the variable from it.
8. **Secrets rotation** schedule for `LAUNCH_SECRET`, `SESSION_SECRET` and the CRM tokens.

## Reporting a problem

Tell the developers at once and do not share the details further. Do not put real donor or beneficiary data in an issue, a message or a test.

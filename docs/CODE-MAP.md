# Code map: where things are

For a developer new to the code. Each folder has a README with its purpose and a table of its files; every file starts with a header saying what it does.

## How a request travels

`app/` draws screens and handles clicks → `app/shared/api.ts` calls the server → `api/` (the host's functions) → `modules/00-platform/` checks who is asking → the pure rules in `modules/NN-*/` → the store.

The same pure rules run in the browser in demo mode (`app/outcomes/demo-change.ts`), so a rule is written once.

## Business rules (`modules/`): no database, no screen

| Folder | Subject |
|---|---|
| 00-platform | Server: sign-in, storage, requests. `outcomes/` has one file for each action |
| 01 to 01f | Reading data in: mapping, CRM connector, pretend CRM, CRM export files, batch audit |
| 02-project-rules | Categories, workflows and benefits |
| 04-triage | Needs attention |
| 04b-commitments | Payments grouped into gifts and plans: units, catch-ups, plans carried on, **payment rules** (`pay-rules.ts`) |
| 05-outcomes | What a gift is for and how full it is |
| 06-projects | Partners and projects (`projects.ts` re-exports one file per subject) |
| 07-beneficiaries | The register and enrolments |
| 08-assignment | Giving a gift to a partner |
| 09-allocation | Giving a gift its place, missed payments, **stalled gifts** |
| 10 to 12 | Outcome records, partner confirmation, progress |
| 13 to 15 | Partner portal, locations, partner costs |
| 16-rules | The plain-English rule list shown on the Rules page |
| 17-dashboard, 18-automation | Figures, and the daily run |
| 19-agreements | Cost agreements |
| 20-platform, 21-standards | Features and organisations; the tests that keep the code tidy |
| 22 to 27 | Templates, outbox, history, report page, senders, email |
| 28-salesforce-import | The Salesforce preset. Salesforce names belong here, not in the core |
| 31-super-partners | Super partners: the links between organisations, what a super partner has waiting, the lines its work orders are made from, and the setup it inherits. Server: `modules/00-platform/super-handler.ts`. Screens: `app/platform/links-*` and `app/super/` |
| 33-look-alike | The "Possible match" question: says when a new name looks like one already saved (a partner, a project, a funder), so the same thing is not saved twice. Asked in `modules/06-projects/requests.ts` and `modules/29-proposals/actions.ts`. Screen: `app/shared/save-as-new.ts` |
| 32-org-profile | An organisation's own profile: name, legal name, registration number, country, main currency, logo, donor care contact. Server: `modules/00-platform/outcomes/profile.ts`. Screen: `app/setup/profile-card.ts`, `app/setup/profile-events.ts` |
| 30-privileges | Roles as sets of privileges: the catalogue by account type, the seven areas of the work with their levels (None, View only, Edit) and which area each server change belongs to, the two saved layers (the platform's standard roles, an organisation's own), added roles, one person's exceptions, and what a person signs in with. Screens: `app/platform/privileges-*` (also the Roles tab of Users) and `app/users/access-panel.ts` |
| 29-proposals | B2B funding: funders and price lists, proposals with add-only lines and amendments, payment terms, price requests, the release protocol, close-out, the funder's own view and roles, the sandbox funder scenarios |

## Screens (`app/`)

| Folder | Subject |
|---|---|
| shared | Pieces every page uses: the View, lists, switch, dialog focus, styles helpers |
| draw, events, session, windows | Drawing the shell, click and change handlers, loading data, pop-up windows |
| setup | Settings pages: Needs attention, Rules, Workflows, Benefits, Categories, Organisation, Audit, Salesforce upload card |
| gifts, partners, projects, beneficiaries, allocation, dashboard | One folder per area of work |
| communications, templates, timeline, portal, platform, users, home | The same |
| proposals, funder | Proposals and funders (staff), and a funder's own screen |

## Where to change common things

| To change | Look at |
|---|---|
| A number used to read payments | `modules/04b-commitments/pay-rules.ts` and `app/setup/rules-settings.ts` |
| The words of a rule | `modules/16-rules/rules.ts` (name the decision) |
| How a Salesforce line is read | `modules/28-salesforce-import/` |
| A new server action | one function in `modules/00-platform/outcomes/`, one line in `table.ts` |
| A new feature switch | `modules/20-platform/features.ts` |

## Rules the tests enforce

Every file has a header and is listed in its folder README (`npm run readmes`); no file over 300 lines without being listed in `modules/21-standards/structure.test.ts`; every rule on the Rules page names a decision in `docs/DECISIONS.md`.

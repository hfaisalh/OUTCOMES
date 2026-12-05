# Roadmap

One module at a time. Each ends with: working screen, tests, module README, decisions logged, Faisal's sign-off.
Last brought in line with the app: 02/12/26 (decisions up to 426). **Kept up to date as we go:** every piece of work ends with this file changed in the same commit. Detail for each module is in its README and in `docs/DECISIONS.md`.

## Where we are

Since 01/12/26: Proposals for B2B funding (funders, price lists, amendments, payment terms that release work orders), sign-in for funders and partners with roles of their type, Users by type, the OUTCOMES administrator dashboard, and a less crowded Dashboard, Rules and Communications (tabs). See the Proposals and Users blocks below.

The gift journey is built from the CRM feed to a closed batch: work order, Assign, Confirm, Allocate, Progress (phases, review, report, complete), Feedback recorded by a person, and the reporting loop for living sponsorships. Around it are the Dashboard, the partner portal and dashboard, Automation, Home with the setup guide, the platform console and Users. The Workflows page now shows the agreed flow chart (rules above, needs below), the side menu folds to icons, and the app's two largest files are split into feature files (see Quality and handover). The agreed order of work now is: **finish the engine (the rules and the earlier stages) before the donor feedback report.**

## Next, in the agreed order (28/11/26)

| # | What | Why | State |
|---|---|---|---|
| N1 | **Failed recurring payments** | Behind, grace days, reports carry on with a reminder, past the grace days a manager decides (DECISIONS 339). | Built 28/11/26. The reminder text is ready and appears when the donor report is built |
| N2 | **Release a place when a plan stops paying** (15 days, manager approval, DECISIONS 74) on the current records | The rules page says it happens. On the rebuilt records (enrolments, allocations) it does not yet. A rule that is claimed but not running is the worst kind. | Built 28/11/26 (Release approvals tab on Allocate, Keep waiting, partner told) |
| N3 | **Sponsorship lifecycle: renewals, lapses, offboarding** | Part of the sponsorship workflow and the sponsorship item type. | Built 28/11/26 (DECISIONS 340): renewal keeps the child for the renewal days, lapses by N1 and N2, offboarding follows the benefit's When a beneficiary ends setting. Telling the sponsor waits for the donor report |
| N4 | **Several gifts funding one outcome, managed under Projects** | The project holds a funding pool for a shared outcome (a pump, a house) and gifts are counted towards it. Agreed 28/11/26. | Built 28/11/26, first part (DECISIONS 341): gifts join one outcome, shown as one row with every donor, project switch. Second part (DECISIONS 342): a shared outcome is one piece of work that starts when funded. Not built: a partner view of the shared outcome as one line |
| N5 | **Agreements library per partner** | Agreements with dated versions and a rate per benefit; new prices make a new agreement and the old one is closed. Active only when BOTH the organisation and the partner have approved it. | Built 28/11/26 (DECISIONS 343): Agreements tab on the partner window, the partner approves or declines on its screen, assignments record their agreement. Not built: costs above the agreement, the agreement on the batch card, invoices |
| N6 | **Finalise the rules page and the workflow engine** | Every rule shown must be one the system really applies, and every applied rule must be shown. | First part built 28/11/26 (DECISIONS 345): each rule and group is traceable to a decision and to code, checked by a test; Beneficiaries, Who sees what and Partner costs added. Workflow diagram agreed 28/11/26 (DECISIONS 346): acceptance is recorded not awaited, agreements never required. Diagram built into the Workflows page 28/11/26 (DECISIONS 347), given the full width, a folding side menu and one icon family 29/11/26 (DECISIONS 348, 349). Done unless the rules change |

After these: donor feedback (module 7 below), then partner data capture.

## Proposals: B2B funding (agreed 01/12/26, DECISIONS 414)

A funder (a B2B organisation or a sister entity) agrees a proposal; partners price its lines; each payment releases the work orders its payment term covers, into each item's own workflow. Built standalone first; the CRM connects later (a B2B gift type, a funder record, a catalogue per funder, a proposal record).

| # | Step | Size | State |
|---|---|---|---|
| PR1 | Rules: funders and catalogues, proposals with add-only lines, versions and amendments, payment terms, payments and matching, price requests, release protocol, close-out | Large | Built 01/12/26 (modules/29-proposals) |
| PR2 | Server: proposals saved with the setup; releases made into work orders by the import; partner answers price requests | Medium | Built 01/12/26 (also in the demo) |
| PR3 | Assignment: the partner chosen on the proposal is offered first; one batch per release per partner | Medium | Built 01/12/26 |
| PR4 | Proposals page and proposal window (Overview, Items, Partners, Payments, Progress, Close and log); Funders and price lists | Large | Built 01/12/26; clicked through end to end in the demo |
| PR5 | Partner screen: price requests ("not an order") | Medium | Built 01/12/26 |
| PR6 | Funder report: delivered against agreed, across partners | Medium | Built 01/12/26: per line agreed, released, work orders, partners, delivered and complete (read as the Progress page reads them), as text to copy, and Open these gifts |
| PR6b | Sandbox sample: two funders and four proposals at four stages, loaded and removed with the sample setup (DECISIONS 415) | Small | Built 01/12/26 |
| PR6c | Sandbox: Remove sample data also removes the sample gifts and their records, so loading again gives a fresh set (DECISIONS 416) | Small | Built 01/12/26 |
| PR8 | Funder sign-in (DECISIONS 417): Funder role on Users with a level (administrator, approver, viewer); the funder's own slice (proposals, waiting approvals, progress, beneficiaries and outcomes as a donor sees them, never partners); online approval; a funder's administrator manages its own people | Medium | Built 01/12/26: server, the funder's own screen, Users page, tester guide PR14 to PR17 |
| PR8b | Staff look at the app as a funder (testing), with the sandbox's sample funders (DECISIONS 418) | Small | Built 01/12/26 |
| PR8c | Sandbox sample sign-ins for partners and funders on Users, usable once given a temporary password (DECISIONS 419) | Small | Built 01/12/26 |
| PR8d | Sandbox scenario for the funder and partner screens: approvals waiting, a price request waiting, the funder's outcomes moving and complete (DECISIONS 420) | Small | Built 01/12/26 |
| U1 | Users by type: tabs, roles of each type, simple columns, square buttons, Organisation administrator (DECISIONS 421) | Medium | Built 02/12/26 |
| U2 | Make a partner or funder from Users with its administrator; Invite their administrator on partner and funder profiles (DECISIONS 421) | Small | Built 02/12/26 |
| U3 | Partners manage their own people; partner roles enforced on the partner's screen | Medium | Built 02/12/26 |
| U4 | Funders list with profile tabs in Proposals (details, price list, proposals, people) | Medium | Built 02/12/26 |
| U5 | Partner list metrics in the one-line rows | Small | Built 02/12/26: gifts, to answer, late, complete, people |
| U6 | OUTCOMES administrator dashboard across organisations | Medium | Built 02/12/26 (DECISIONS 423): totals and a row an organisation, counts and dates only |
| U7 | Privileges, step 1: a role is a set of privileges, changed on the Privileges tab of the platform console | Medium | Built 02/12/26 (DECISIONS 428): the three account types, one row a role, a role opened in place, an explanation on each privilege; the 11 privileges the server enforces today |
| U7b | Platform console: Activity tab for the platform's activity and administrators (DECISIONS 429) | Small | Built 02/12/26 |
| U8 | Roles for an organisation: its administrator changes what a role holds and adds, renames and removes its own roles on the Roles tab of Users; the platform adds standard roles; every role list reads the saved roles | Medium | Built 02/12/26 (DECISIONS 430) |
| U9 | A person's Access panel on Users that says where each privilege comes from, and a person's own exceptions to their role (as the role, always on, always off) | Medium | Built 02/12/26 (DECISIONS 431) |
| U10 | The work in seven areas, each None, View only or Edit: set on the role screen, Edit enforced on the server for every change, View deciding the menu, and Beneficiaries and Proposals not sent to a person with None | Large | Built 02/12/26 (DECISIONS 433) |
| U11 | A Delete level, with icons for view, edit and delete; a level per area in a person's Access panel; a View only notice on pages; the partner's screen names the real role; no question-mark cursor | Medium | Built 02/12/26 (DECISIONS 435) |
| SP1 | Super partners, step 1: the link between two organisations and the handover (Sent to you, work orders made, setup inherited) | Large | Built 02/12/26 (DECISIONS 436) |
| SP1b | Super partners start from the partner's profile (its own organisation, or a request an existing one accepts); the super partner chooses Accept (deliver) or Delegate for each batch; one sign-in with two views; the platform's Links tab is a monitor | Large | Built 02/12/26 (DECISIONS 437) |
| SP1c | A test world from the platform console: a funding sandbox and its super partner's sandbox, filled and taken through every stage, the delegated gifts included | Medium | Built 02/12/26 (DECISIONS 438) |
| SP1d | First click-through of a test world, and its fixes: the Delegated mark, features on in a test world and inherited by a super partner's organisation, the organisation's own name under the logo, journey tiles on one row, sample staff for each role | Small | Done 02/12/26 (DECISIONS 439). The items left open from it were closed in SP1f |
| SP1e | Delete a sandbox from the platform console (its super partner's sandbox with it), and one Organisations table in place of two | Small | Done 02/12/26 (DECISIONS 440, 441, 442), and checked on the live site. |
| SP1f | Fixes after the live click-through: the Make an organisation form opens beside its button, Ready (sample) for projects the sample equipped, the sandbox wording at the foot of the menu, the sample partner renamed in a super partner's sandbox, Delegated to you in its Gifts list | Small | Done 02/12/26 (DECISIONS 443) |
| SP1g | Super partner as a switch at the top of a partner's window, with a popup for the details: off, orange while pending approval, green when approved | Small | Done 02/12/26 (DECISIONS 444). |
| SP1h | The super partner popup asks for the organisation's name and, when the partner has no administrator, the person who will run it; the switch is on the New partner screen, where it saves the partner first | Small | Done 02/12/26 (DECISIONS 445) |
| SP1i | Withdraw a pending super partner request, with an are-you-sure popup | Small | Done 02/12/26 (DECISIONS 446) |
| 19p | Platform console: filter the Organisations list by kind (All, Production, Sandbox) | Small | Done 02/12/26 (DECISIONS 447) |
| 19q | Short codes: made by OUTCOMES from a few characters of the name, not asked for, not shown in lists; deleting asks for the word DELETE | Small | Done 02/12/26 (DECISIONS 448) |
| 19r | The Getting started card is removed from the Dashboard; the Home page's Set up guide is the one place | Small | Done 02/12/26 (DECISIONS 449) |
| 19s | Items can be set up before any gift: the Catalogue items file loads on its own and its feedback items are listed on Workflows and Benefits | Small | Done 02/12/26 (DECISIONS 450) |
| 19t | The Home Set up guide rewritten for a new organisation: how it works, five parts, setup before gifts, what to have ready, words explained, steps for funders and roles | Small | Done 02/12/26 (DECISIONS 451) |
| 19u | An organisation's own profile on the Organisation page (name, legal name, registration number, country, main currency, website, donor care contact, logo), and it is the first step of the Set up guide | Small | Done 02/12/26 (DECISIONS 452) |
| 19v | Donor communications split out of Setup as an eighth area of the work; older roles and exceptions keep what they held | Small | Done 02/12/26 (DECISIONS 453) |
| 19w | Only the Administrator is a fixed role: a new organisation starts with it alone, existing roles can be renamed and removed, and a new role starts from a starting point (by what a person does, or how much they may do), empty, or as a copy | Medium | Done 02/12/26 (DECISIONS 454) |
| 19w2 | A partner's and a funder's standard roles can be renamed and removed too; only each type's Administrator is fixed | Small | Done 03/12/26 (DECISIONS 455) |
| 19z | First pass over a new organisation's screens: no MWF wording, Users on by default, Organisation page reordered, Accept the suggested types, Benefits table fits | Medium | Done 03/12/26 (DECISIONS 456) |
| 19x | A "See partner costs and rates" switch for a role: the figures are not sent to a person without it, agreements cannot be changed, and saved rates are kept | Medium | Done 03/12/26 (DECISIONS 457) |
| 19z2 | Progress list one line a row with compact actions; the older outcome records tab hidden where there are none | Small | Done 03/12/26 (DECISIONS 458) |
| 19z3 | A directly connected organisation may keep a catalogue; suggestions know more building words (MWF's catalogue: 28 of 34 workflows and 30 of 34 types suggested) | Small | Done 03/12/26 (DECISIONS 459, 460) |
| 19z4 | Possible match: a new partner, project or funder whose name looks like one already saved is asked about first, with Save as new | Small | Done 03/12/26 (DECISIONS 461) |
| 19z6 | The older Structure tab of a partner shown only where it is still used; a new partner goes on to its agreements | Small | Done 03/12/26 (DECISIONS 462) |
| 19z7 | Developer briefs brought up to date: `docs/CRM-API-BRIEF.md` rewritten in the CRM's own code terms (Export Centre columns, feed, catalogue by ID, report-back, sign-in, donor messages, contract v1 additions, name check, B2B later) and a new `docs/SALESFORCE-API-BRIEF.md` (three decisions, access, reads, write-back) | Small | Drafted 03/12/26, for Faisal to review and send |
| 19z8 | The CRM, Salesforce and OUTCOMES compared, from the CRM's code and Salesforce Setup (read only): the crosswalk, 16 misalignments, what the programme model is really used for, what to borrow (`docs/SYSTEMS-COMPARISON.md`) | Small | Written 03/12/26, for Faisal and both developer teams |
| SL0 | A Salesforce gift held by a rep is loaded as received and marked with an icon; a Money column filters to them (DECISIONS 464) | Small | Done 03/12/26 |
| SL0b | Trusted or Caution for each rep: a cautioned rep's held gifts are parked until approved, singly or many at once | Medium | Proposed by Faisal 03/12/26. Needs the rep on every gift first |
| SL1a | Ready-made sets of sections for a workflow, one in the words Salesforce uses for a delivery (DECISIONS 471) | Small | Done 03/12/26 |
| SL1 | Lessons from Salesforce (DECISIONS 463), the rest: step names for a batch; Failing then Lapsed; Waitlisted | Medium, in steps | Agreed, not built |
| SL2 | Three guard rules as workflow switches: stages in order, a plate name before ordering, a closed delivery stays closed | Small | Agreed, not built |
| SL3 | A Process again action on an item held in Needs attention | Small | Agreed, not built |
| SL4 | Capacity per month and districts on a partner, used by the suggested partner | Medium | Agreed, not built |
| SL5 | A re-check of a beneficiary's eligibility every so many months | Medium | Agreed, not built |
| SL6 | The legal entity on a record, inside one organisation | Medium | Agreed, not built. Needs a design first |
| SL7 | A Configure level above Edit, so setup is kept apart from daily work | Medium | Agreed, not built |
| SL8 | A role of its own for the in-built assistant | Small | Agreed. Built with the assistant |
| SL10 | A person may hold two roles at once | Small | Agreed 03/12/26, not built |
| SL9 | One narrow key for each connected system | Small | Agreed. Built when the CRM or Salesforce connects |
| ENV1 | Three states for an organisation: Sandbox (invented data, never promoted), Stage (real data and setup, nothing sent out) and Live, with Make this stage live keeping the setup and records in place (DECISIONS 469) | Medium | Done 03/12/26 |
| ENV2 | Keep the sandbox's invented data and scenarios up to date with each new feature (rep-held gifts, Direct Debit references, an unknown benefit, a CRM connection to try); going live with the setup only; copying a Stage's setup to another organisation | Medium, in steps | Asked for by Faisal 03/12/26. Not built. 04/12/26: the sandbox sample now has gifts held by a rep (Sample Rep A). Still to add: a by-hand gift, Direct Debit references, an unknown benefit |
| UP1 | Salesforce upload: an unknown benefit is asked about and remembered, the second file is optional; Direct Debit plans are read from the reference (DECISIONS 465) | Medium | Done 03/12/26 |
| UP2 | Salesforce upload: lines not loaded shown in tabs by reason, with what to do for each (DECISIONS 465) | Small | Done 03/12/26 |
| UP5 | List rows one line where they can be, two at most, buttons always on screen (DECISIONS 478) | Small | Done 04/12/26 for Progress, Partners, Assignment and Proposals. Other lists checked as they are reviewed |
| UP6 | Home: a "Needs you now" row under the doors, one tile for each thing to do, straight to its page (DECISIONS 479) | Small | Done 04/12/26 |
| UP7 | One total for a recurring gift across the CRM, Salesforce and the old website; false "missing instalments" fixed; explanations behind an info button that works by touch; a gift that needs a look says why (DECISIONS 484, 485) | Medium | Done 04/12/26 for the gift window. The info button is to be used on other screens as they are reviewed |
| UP8 | Project window: benefits grid with a finder, partners as a draggable ordered list, clusters marked as tiers, location list closes (DECISIONS 487); flow chart bands stop at the stage reached (DECISIONS 486); currency from a checked list (DECISIONS 488) | Small | Done 04/12/26 |
| FX1 | A currency converter like the CRM's, with the rate locked on the day an agreement is approved | Medium | Asked 04/12/26. Not built |
| UP9 | Open a batch from the Batches list; Batches sent and Batches received as two tabs with counts (DECISIONS 489) | Small | Done 04/12/26 |
| AS1 | In Assignment, show the kind of each partner in the list (implementing partner, or an organisation we fund onward) so the choice between funding onward and implementing is seen | Small | Asked 04/12/26. To agree the wording first |
| UP10 | Desktop windows use the screen: wide windows of one height, sections in two columns, facts several to a line, the gift window on one screen (DECISIONS 490). Then window by window: Partner (done), Gift (done), Progress review (done), Project, Beneficiary, Proposal, then the Settings pages | Large, in steps | Started 04/12/26 |
| UP11 | Lists: headings stay in view (DECISIONS 493); each person's hidden columns, sort, column widths and compact rows are remembered (DECISIONS 494) | Small | Done 04/12/26, kept in the browser. Later: keep them on the server so they follow a person to another computer |
| UP12 | A gift opens as a side panel on a wide screen, with the list still in use and Up and Down to move through it (DECISIONS 495) | Medium | Done 04/12/26 for Gifts. The other lists after it has been used for real |
| UP13 | An outcome has its own window (DECISIONS 498). A Salesforce activity is read as cause and project, and a joined Salesforce plan is one run of numbers (DECISIONS 497) | Small | Done 04/12/26. To do: load the Salesforce files again in MWF Rehearsal so saved gifts take the new cause and project; show the real stage on an outcome |
| HM1 | Three systems in harmony: an extensive brief of where Salesforce, the CRM and OUTCOMES do not line up, from a deep dive of Salesforce's setup and code (`docs/SALESFORCE-MISALIGNMENT-BRIEF.md`) | Large, over several nights | Version 1.0 written 04/12/26 from Salesforce's own code: 46 findings in six groups, a three-way map of 24 nodes, what to adopt each way, six recommendations. Still to read: lookup table rows, record counts, the inside of the flows, permission sets, reports, settings rows |
| KB1 | A knowledge base for the team and the future help agent (`docs/knowledge/`) | Ongoing | Started 04/12/26. Eleven articles, five of them on Salesforce. Grows with each piece of work |
| UP4 | The remaining browser "are you sure" boxes become questions inside the page (DECISIONS 466, 480) | Small | Done 04/12/26: one shared question window (`app/shared/ask.ts`) in the eight places left, and a test that fails if a browser box comes back |
| UP3 | The same diagnostics tabs for the CRM upload, and tick-many actions inside a tab | Medium | Not built |
| API1 | Connect the CRM's API: the reader follows the CRM's pages and two keys; a connection card where the address and keys are typed, locked and saved, with Test the connection (DECISIONS 467, 468) | Medium | Built 03/12/26. Next: Faisal types the sandbox keys on the card of a sandbox organisation and presses Test |
| API2 | The live CRM into MWF Rehearsal, compared with the file upload; remember `server_time` as the next `since`; read the newer columns (segment, plate name, donor note) | Medium | After API1 passes |
| BK1 | Backups: one every night for every organisation, and Back up now on the Organisation page; the last 7 nightly and 5 by hand are kept (DECISIONS 470) | Medium | Done 03/12/26 |
| BK2 | Put a backup back from the platform console, with a typed confirmation; download a backup | Medium | Not built. Today a platform operator runs a script |
| ENV3 | Delete MWF HQ and MWF Rehearsal once the new Stage (MINHAJ WELFARE FOUNDATION) is in use. Its setup is built from scratch, not copied | Small | Faisal 03/12/26. Waits for his word, after a last backup |
| ID1 | One sign-in for a person across organisations: the same email and password is one person, who switches between their organisations; adding someone who already uses OUTCOMES asks for no password (DECISIONS 473) | Medium | Done 03/12/26 |
| ID2 | The rest of one sign-in: a chooser straight after sign-in (DECISIONS 483); the add forms and the invitation words for a person who already uses OUTCOMES; a partner's or funder's own administrator adding a known person | Small, in steps | Chooser done 04/12/26. The rest not built |
| ENV4 | A staging copy of OUTCOMES itself, so a change is tried before it reaches the live address | Medium | Parked by Faisal 03/12/26 |
| API3 | A gift marked by hand in the CRM for feedback is asked about on its own as a special request; Read everything again on the CRM connection card (DECISIONS 476) | Small | Done 04/12/26 |
| API4 | Waiting on the CRM developer: the catalogue call (section B, being built). The USA website is not to be added to the UK connection's organisation without the site lock set (DECISIONS 500). `receipt_no` is no longer needed: the order number is read from the order reference (DECISIONS 499). Also asked (CRM-API-NEXT 2b): a plan corrected on its Assignment tab should come again in the feed. Then: read the catalogue from the API, and Read everything again | Small | Asked 03/12/26, updated 04/12/26 after reading the CRM's code ([knowledge/crm-outcomes-api.md](knowledge/crm-outcomes-api.md)) |
| ORG1 | Site lock: an organisation takes only the CRM sites on its list (Organisation, Profile). One connection can serve every site | Small | Built 04/12/26 (DECISIONS 500). To do: set GB on MWF 2; hold Salesforce uploads to the lock |
| ORG2 | Internal and external organisations: chosen as the organisation is made (the Super partner window, the platform console); only an internal organisation makes an internal one | Small | Built 04/12/26 (DECISIONS 501). To do: set MWF 2 to Internal in the console |
| ORG3 | One shared CRM connection for internal organisations, typed once; an internal organisation is made already on it when its sites are given | Medium | Built 04/12/26 (DECISIONS 502). To do on the live app: set MWF 2 Internal and its sites to GB, then Share this connection. Confirmed in the CRM's code 04/12/26: it has one connection and one key of each kind for every site |
| ORG4 | Make an organisation from a funder's profile: it becomes linked to that funder and we are its super partner, in one step | Medium | Built 04/12/26 (DECISIONS 503). Next for links: progress and the report flowing back to the funding organisation |
| BEN9 | Beneficiary window: Download and Erase buttons work, erasing asks for the ID and then a confirmation, Active is a switch at the top | Small | Done 04/12/26 (DECISIONS 506) |
| UP11 | One "are you sure" for every removal: a shared question, applied to the 16 buttons that removed on one click and the 4 that used the browser's own box, with a standing test | Small | Done 04/12/26 (DECISIONS 507) |
| BEN10 | A beneficiary is removed by whoever entered them, with a reason; a removed record is kept, opened only with a logged reason, and erased for good only when the law requires it | Medium | Built 04/12/26 (DECISIONS 508). Later: the admission disclaimer as a signed document; a removed record's History beside it |
| PR7b | Keep every CRM catalogue at each pull, with versions and a log of price changes, to refer to for closed proposals; funder payments of one order shown together; a currency converter from the CRM | Medium | Catalogues wait for the CRM's catalogue call. The others later |
| QA1 | A testing checklist inside every sandbox (Settings, Testing checklist): 106 checks grouped by the menu in dependency order, marked Works or Problem, and asked again when a check changes | Medium | Built 04/12/26 (DECISIONS 510). Kept current with each piece of work |
| UI9 | Platform console: the organisations list fits its width, one line each, and an organisation opens in a window with tabs (Details, People, Features, Delete) | Small | Built 04/12/26 (DECISIONS 511) |
| UI10 | The product is named AMAL Platform on every screen, in messages, the tester guide and the knowledge base; OUTCOMES stays as the working name of the code. The name stands for Accountable Management of the Aid Lifecycle, shown on the sign-in page | Small | Built 05/12/26 (DECISIONS 525). Open: a trade mark search, the domain, and a web address in the new name |
| UI11 | The AMAL emblem (Faisal's drawing, traced into vector art) replaces the tick everywhere; the file set is in `docs/brand/` | Small | Built 05/12/26 (DECISIONS 526). Open: look-alike search; a wider-gap version for browser tabs if needed |
| UI12 | Document store card: one-line labels so the boxes sit level; Save reads Saving and then says Saved with the time | Small | Built 05/12/26 (DECISIONS 527) |
| PK1 | MWF Pakistan projects team: their master sheet and the 35 sheets behind it read and mapped to AMAL Platform (`docs/PAKISTAN-TEAM-METHODS.md`) | Small | Written 05/12/26. Decided (DECISIONS 529): own organisation as a super partner; AMAL gives codes; ideas 1 to 9 agreed |
| PK2 | Updates diary on a project: a dated note in any language, an optional link, and "blocked, waiting for" | Medium | Built 05/12/26 (DECISIONS 530). On a project; a batch and an outcome later |
| PK3 | Project header: start, planned end, place, lead; the result in their words, with Running late while open | Small | Built 05/12/26 (DECISIONS 530) |
| PK4 | "Waiting for" list: every open blocker, by who is waited for and for how long | Small | Built 05/12/26 (DECISIONS 530), as a card on the Projects page |
| PK5 | Codes given by AMAL to a house or a pump | None | Already built (DECISIONS 105): every outcome gets an ID from its kind's prefix and a number that is never used twice. Needs only the prefixes set for the Pakistan organisation (Rules, Benefits, ID prefix), for example a pump prefix and a house prefix |
| PK6 | Ready workflows in their stages (house, pump, livelihood, one-day distribution) | Small each | Agreed, not built |
| PK7 | Distribution record: one event, a place, a date, a lead, and how many people or packs (un-parked) | Medium | Agreed, not built |
| PK8 | Period report (PPR) for a programme, a funder or a place | Medium to large | Agreed, not built |
| PK9 | Completion report (PCR) with approved against the partner's own cost figure | Medium | Agreed, not built. After PK8 |
| PK10 | Source order: work paid from the organisation's own money (a Source), with items from its own list, one approver, one a month for a standing programme, seen only by the organisation that raised it | Medium | Built 05/12/26 (DECISIONS 531): Sources and Source orders are two tabs of Proposals; approval makes the work orders; Projects shows Paid by. Not in the demo (a signed-in organisation only). Later: an item added on screen (today the items list comes from the Catalogue items file) |
| PK11 | Later picks from the sheets behind: an evidence checklist on a project or event; GPS and survey answers on a pump or a house; the diary on a batch and an outcome | Small each | Not agreed yet |
| UI10 | Lists lead to the work: a gift's Stage, and a line of a list opened from the Dashboard, go to its batch, Allocate or its Progress window | Medium | Built 04/12/26 (DECISIONS 512). Later: Allocate opened on the one gift |
| UI11 | Funder payments waiting as a list, each counted in its own window | Small | Built 04/12/26 (DECISIONS 513) |
| QA2 | The sandbox sample carries the newest work (reps, funder payments waiting, a removed record), and a test world is a chain of three sandboxes | Medium | Built 04/12/26 (DECISIONS 509) |
| REP1 | The rep register: contact ID, name and standing, filled from the gifts, with every rep Trusted and Caution shown but switched off | Small | Built 04/12/26 (DECISIONS 504). Empty until the CRM sends `rep_id` and `rep_name` |
| REP2 | The rules of Caution: what a cautioned rep's gifts wait for (the deposit confirmed), and no message or reminder until then | Medium | Waiting on the CRM's rep fields and Faisal's rules. Needed before donor emails are sent |
| OUT1 | Outbox: a person approves every message before it is sent or downloaded; tick several (or all shown) and approve them together, on the exact messages ticked, with one confirmation | Small | Built 05/12/26 (DECISIONS 514) |
| POE1 | Protocols of Engagement: a first map of how MWF works with funders and partners, and as the middle organisation, in eight stages with gates, the gaps found, and where OUTCOMES could carry it (`docs/PROTOCOLS-OF-ENGAGEMENT.md`) | Medium | Mapped 05/12/26, waiting for MWF's decisions (its section 9). Nothing built |
| POE2 | Funder to fundee: the journey in 24 steps from the board's decision to closure, what OUTCOMES covers today, and nine building blocks to discuss (`docs/FUNDER-FUNDEE-JOURNEY.md`) | Medium | Mapped 05/12/26 for discussion. Nothing built, no order agreed |
| GOV1 | Governance, phase A of the funder to fundee journey: the standing profile with its assessment, the protocol (who signs what), the due diligence library, board mandates signed as the protocol asks, and calls for proposal drafted from a mandate. One menu entry, its own switch and its own area | Large | Built 05/12/26 (DECISIONS 515). Details provisional until Faisal confirms |
| GOV6 | The relationship ladder, step 1: the new standing profile fields, each marked public or after MoU, and the two packs to send (public and full) | Small | Built 05/12/26 (DECISIONS 516) |
| GOV7 | The MoU as a form: mutual wording of 14 clauses, drawn as a document, frozen and versioned when sent for signature, signed on our side as the protocol asks and their signature recorded, in force for three years; a due diligence approval needs one in force | Medium | Built 05/12/26 (DECISIONS 517). Wording to be confirmed by a solicitor |
| GOV7b | Papers issued by others: issuer, number and a link to the original, held in the organisation's own document store; links refused outside the store and never in the public pack; expiry on Home | Small | Built 05/12/26 (DECISIONS 518) |
| DOC1 | Document store, step A: the connection on the Organisation page (Google Drive first), the master folder, a Test button, and the filing rules | Medium | Built 05/12/26 (DECISIONS 520). To be proven against MWF's own Workspace once its administrator has done the setup note |
| UI9 | Sign-in page in two halves: what OUTCOMES is (headline, three points, a gift's journey) beside the form; a short band on a phone | Small | Built 05/12/26 (DECISIONS 524) |
| DOC2 | Step B: Upload on the Documents and Policies lines of the profile, filed and named by OUTCOMES, the older version moved to Superseded, the link filled in by itself (3 MB a file for now) | Medium | Built 05/12/26 (DECISIONS 521). Proven against a pretend drive only |
| DOC2b | Larger files: send straight from the browser to the store | Small | After the real connection is proven |
| DOC3 | Step C: a folder for each partner and funder; what they send filed in their due diligence file; the signed MoU filed; identity documents in a restricted folder | Medium | After DOC2 |
| DOC4 | Step D: versions and the Superseded folder; a check that filed documents still exist; giving a document to a partner through OUTCOMES | Medium | After DOC3 |
| GOV9 | An AI check that reads a linked document and says whether it holds what the entry claims, and what is missing | Medium | Later: needs a connection to the document store and Faisal's decision on which documents may be read |
| GOV7c | The funding agreement as a form, fed by the approved proposal and drawn as a document | Medium | Later |
| GOV7d | Send an MoU to the other organisation inside OUTCOMES, or by a read-only link, and let them sign there | Medium | Later |
| GOV8 | Relationships: every partner and funder on the ladder (MoU, due diligence, work under way), the next step, and a warning in words where work is under way without the steps before it | Medium | Built 05/12/26 (DECISIONS 519). Warns, never blocks |
| GOV2 | Send a standing profile to another organisation on OUTCOMES, and accept theirs into a due diligence file | Medium | Next for Governance |
| GOV3 | Send a call to the invited organisations and receive proposals against it (journey steps 5 to 8) | Large | Later |
| GOV4 | Stop or warn when work starts with a partner or funder whose due diligence file is not current | Small | Later, needs Faisal's rule |
| GOV5 | Attach the documents themselves to a profile or a file | Medium | Later, needs a decision on where files are kept |
| API5 | OUTCOMES side of the catalogue call: a reader that follows its pages, and a Read the catalogue button on the CRM connection card that keeps the items in place of the file upload (DECISIONS 481) | Small | Built 04/12/26, tested against the written spec only. To try on the real CRM when the developer ships section B. Later: segments, bundles and price lines; reading it in the nightly run |
| API6 | Remove a saved report-back key on its own, so a sandbox key is never left beside a live address (DECISIONS 482) | Small | Done 04/12/26 |
| 19z5 | Possible match, the rest: partners and funders made on Users, benefits and catalogue items, places, users, and a list of possible duplicates already saved | Small, in steps | Planned |
| 19y | Where a person works: limiting one person to some partners, projects or clusters (the cluster manager) | Medium | Discussed, not built |
| SP2 | Super partners: progress, the beneficiary or outcome and the report flowing back to the funding organisation's gift, with its review before its donor is told | Large | Agreed, not built |
| SP3 | Super partners: a recurring gift's later payments, pauses and stops reaching the super partner | Medium | Agreed, not built |
| SP4 | Super partners: the transfer on a proposal with payment terms; taking a gift back; the whole chain on one screen; what "sees its partners" shows | Medium, in steps | Agreed, not built |
| U12 | Privileges, later: hide each button of an area from a View only person, page by page; withhold the records of the other five areas from a person with None | Medium, in steps | Not built. The tester guide was rebuilt 02/12/26: one page by role, with Roles and access, the five phases and the platform console |
| PR9 | Funders sign in with their CRM credentials | Small | Waits for the CRM |
| PR7a | A funder's payment arriving from the CRM: recognised by the funder's CRM price list, waiting on Gifts and Proposals, matched and counted on a proposal, with a suggested breakdown when no payment term is waiting; a gift moved to another price list keeps a note and is never changed silently | Medium | Built 04/12/26 (DECISIONS 505). Idle until a funder is given its CRM price list ID |
| PR7 | The CRM's side: a gift's price list after it is moved by hand, a proposal ID on the gift, and funders, catalogues and proposals read from the CRM | Small | Waits for the CRM developer (catalogues in progress) |

## Suggested order (parked 30/11/26, to be built when Faisal says)

| # | Step | What it covers | Can it be built unattended? |
|---|---|---|---|
| 1 | Staging database | A separate Neon branch so test builds stop sharing the live database | No: needs a Neon branch and a Vercel setting from Faisal |
| 2 | Links to other systems, and standard statuses | Each record keeps OUTCOMES' ID plus a list of system and ID; a small set of statuses that every workflow stage rolls up to | Yes |
| 3 | Upload screen (gifts built 30/11/26; children from the sponsorship list still to do) | The Salesforce files and the sponsorship list: matching, preview, unmatched list, drag to correct, sandbox first, nothing sent to donors | Yes, in the sandbox, behind a switch. Faisal reviews before real data |
| 4 | Delivery record and sync queue | One entry per benefit received, with its agreed rate; changes for another system queued, retried and logged | The record yes. Sending to Salesforce needs the developer's agreement |
| 5 | Evidence form builder, then the offline field app, then quality visits | Fields, photos and location per stage, versioned; installable web app that works offline; random visits that only score the partner (decision 385) | The form builder yes. The field app needs the agents' phone types |

Rules for all of it: add beside what exists, behind feature switches; Salesforce stays a preset; a preferred institute that is full means the gift goes elsewhere (decision 385).

## Built

| # | Module | State | What it does |
|---|---|---|---|
| 0 | **Application shell** | Built | CRM-style shell in `app/`, side menu from permissions, top bar, Home first. |
| 0b | **Platform (sign-in, storage, pick-up)** | Built, in use | Launch token from the CRM, per-organisation storage, scheduled pick-up, live mode. Email and password accounts; the passphrase is gone (DECISIONS 334). See `modules/00-platform/README.md`, `docs/SERVER-SETUP.md`. |
| 1 | **Data sources and field mapping** | Built | Generic model with source presets. Load a file, drag columns onto fields, value mapping, issue list, saved setup. `modules/01-data-mapping/README.md`. |
| 1c | **CRM connector and work orders** | Built | Reads the feed, makes work orders for items that need feedback, keeps unmapped items unrouted, reports status back. `docs/CRM-FEED-SPEC.md`. The developer brief is `docs/CRM-API-BRIEF.md`; before connecting, read the feed in pages and use a separate report-back token (DECISIONS 372). Later: send donor messages through the CRM (brief part D, DECISIONS 378). |
| 1d | **Pretend CRM for testing** | Built | A feed generator that behaves like a CRM (DECISIONS 39). |
| 1e | **CRM export adapter** | Built | Turns the CRM export files into feed rows so OUTCOMES runs on uploaded CSV files, no CRM needed (DECISIONS 42). |
| 1f | **Batch audit** | Built | Every import is compared with the saved work orders and reports added, changed, moved and removed lines. |
| 2 | **Project rules** | Built | Items into categories, frameworks, workflows. Per workflow: stages, fulfilled stage, reporting loop in months, days to move an unanswered work order, review rules. `modules/02-project-rules/README.md`. |
| 3 | **Donor link and centres** | Built (logic), screens wait for the CRM | Credit chain and who a report goes to (DECISIONS 44). |
| 4 | **Needs attention** | Built | One list of everything that needs a person. |
| 4b | **Commitments** | Built | Each recurring gift as one record, paid of planned, things needing a look. |
| 5a | **Outcomes (first cut)** | Built | Outcomes with a framework and capacity, status pies, move and release. |
| 6 | **Projects and partners** | Built | Projects with clusters, partner profile with nothing fixed, due diligence gating, benefit terms and agreed rates (DECISIONS 290). |
| 7 | **Beneficiary register** | Built | People and households with a permanent ID, duplicate check, enrolments. Tiles, gaps and failed payments views. |
| 8 | **Assignment** | Built | First eligible partner with room, in the project's order, automatic or suggested, with numbered batches. |
| 8b | **Batches** | Built | Numbered per partner, covered count, close when every gift is complete. Not built: the days to build records and transfer, auto confirm for prefilled stock, the advance rule and orphans (both parked). |
| 9 | **Allocate** | Built | A gift fills an open place or, where the gift comes first, creates an outcome. Lowest fill first, reasons for waiting, a Reset. |
| 9b | **Parked outcomes** | Built | A partner loads outcomes ahead of any gift. Not built: more details per outcome, loading from a file. |
| 10 | **Outcomes list** | Built | One line per outcome with filters, tiles and twelve month pies. Not built: several gifts funding one outcome (N4), recipients. |
| 11 | **Confirmation** | Built | The partner confirms or refuses within the workflow's days. A refusal needs a reason and returns the gift to Assignment. On behalf included. |
| 12 | **Progress** | Built | Phases, review with rejection and a review window, report, complete, feedback, loop rounds, closing a batch. The partner sees a rejection and its reason. |
| 13 | **Partner portal** | Built (core) | Own-data rule, email sign-in, home dashboard, inbox, work order details, costs, rates. Not built: adding beneficiaries by CSV or one by one, mobile entry (later, after the rules). |
| 14 | **Locations** | Built | Validated places from a free search, Area picker, Dashboard map and fix window. Not built: bulk check of CSV areas. |
| 15 | **Partner costs** | Built (record only) | Costs by partner, category and benefit. Not built: own categories, cost per beneficiary, export, invoices. |
| 16 | **Rules page** | Built | The rules the system applies, in plain English, with the settings that can change and a coverage view. See N6. |
| 17 | **Dashboard** | Built | Seven-stage gift journey, age against stage scatter (click to open gifts), trends, partner and benefit sections, review as a metric, map. |
| 18 | **Automation** | Built | Reminders, late notices, moving unanswered work orders (one by one, not by batch), partner inbox, assign and allocate, a daily run; every rule changeable. `modules/18-automation/README.md`. |
| 12b | **Review** | Reworked 29/11/26 (DECISIONS 360) | A gift is reviewable only after the partner has delivered (an implied phase for a workflow with none); the review window has Gift, Beneficiary or Outcome, Donor report and Review tabs, and Reviewed needs every tab ticked. Not built: an outcome's own stored details. |
| 19d | **Special requests and unusual gifts** | Agreed, not built (DECISIONS 380) | Built: the continuation question after a Direct Debit change, and assignment of custom amounts with units set (DECISIONS 383). A joined plan keeps every payment's own plan ID (390). A benefit chosen for one gift built (DECISIONS 384). Next: donor requests; rep on the gift; pledges; a cut-off for gifts fulfilled before OUTCOMES (asked, not agreed). Then: donor request on a gift; manual benefit for one gift; rep on the gift; pledges |
| 19e | **Move from the spreadsheet framework** | Part 1 built 30/11/26 (DECISIONS 386) | Data > Upload files takes the two Salesforce exports beside the CRM files (switch: Salesforce files). Next: Faisal checks it in a rehearsal organisation; then children from the sponsorship list, and open pumps and batches. Child ID is only in the spreadsheets |
| 19f | **Payment rules on the Rules page, and saving up** | Steps 1 and 2 built 01/12/26 (DECISIONS 395, 399); 3 and 4 not built (391, 396) | Step 1: the numbers used to read payments become settings (including joining same-day parts, built fixed as DECISIONS 392). Step 2: amounts off the catalogue save up to one outcome. Answered (DECISIONS 393): own money only; pumps already on the spreadsheet are matched first; no donor resumed after reminders is stalled. All answered (394): price at the first payment; stalled after the 15 grace days; reminders shown in the gift's History until email is set up. Order: settings (done), reminders and stalled (done 01/12/26 behind a switch that is off, DECISIONS 399), tracking match, saving up (waits: Salesforce has its own engine, see docs/SALESFORCE-LEARNINGS.md) |
| 19g | **Same donor in the CRM and Salesforce** | Built 01/12/26 (DECISIONS 403, 405); contact comparison waits for the CRM Donors export | Upload screen compares every CRM order, questions in Needs attention with evidence and undo. Next: email, phone and postcode, from the CRM Donors export (needs Faisal's yes to create it). |
| 19h | **Design ideas from template review** | Batch 1 of 5 built 01/12/26 (DECISIONS 404), colour and charts (406) | `docs/DESIGN-IDEAS.md`. Built: Undo on the done message, chips in Needs attention, stage tracker on the gift. Next: profiles in a side panel, fund buckets, sponsorship month grid, dashboard charts |
| 19j | **Salesforce plans split by activity name** | Done 03/12/26 (DECISIONS 464) | Payments are joined by benefit. A plan keeps its ID from its earliest payment, so correct plans are untouched. Checked on 03/12/26 by uploading again into MWF Rehearsal: Salesforce plans went from 605 to 351, 302 saved gifts moved to their right plan, and nothing assigned or allocated was left on a plan that no longer exists |
| 19k | **Review fixes: plan squares, Other benefits, cluster places, dates** | Done 01/12/26 (DECISIONS 410) | Late-starting plans drawn by instalment number, completed plans expect nothing; Other benefits listed under the river; checked Location when adding a cluster; calendar for date of birth |
| 19o | **River chart in five phases** | Done 02/12/26 (DECISIONS 434) | Gift, Benefit, Assigned (the partner, once it has accepted), Delivered (the partner's work done and approved) and Complete (reported to the donor). Next: agree the partner's prerequisites and the organisation's approval for Delivered |
| 19l | **River chart by value** | Done 01/12/26 (DECISIONS 411) | Bands sized by money paid, in the main currency; switch back to a count of gifts; benefits named and folded by value |
| 19m | **Click a chart to see its gifts** | Done 01/12/26 (DECISIONS 412) | River names, bands and Other benefits, and the orders chart months and legend, open the Gifts list on those gifts |
| 19n | **Sign out on inactivity only** | Done 01/12/26 (DECISIONS 413) | Each request, and the person's clicks and typing, renew the session; signed out after one hour with no activity |
| 19i | **Mobile view of every screen** | Later (asked 01/12/26) | The same layouts reflow for a phone, no separate phone screens. Charts done (DECISIONS 408). To do: a screen by screen pass at phone width, starting with the tall journey card on the Dashboard and the wide lists |
| 19f | **Feel part of the CRM** | Parked for later (30/11/26) | OUTCOMES shown inside CRM pages (crm.minhajwelfare.org and each country's own CRM address), signed in, embedded view, a direct address per screen. Not to live in the CRM code |
| 19c | **Sandboxes** | Sample data is one press, gifts included (DECISIONS 374). Team QA pack in `docs/qa/`. The Dashboard viewer role fault is fixed (DECISIONS 379) | Next: New sandbox and Reset buttons, each organisation showing its own name, expiry; a separate copy before any client trial. |
| 19b | **Shared beneficiaries** | Step 1 of 4 built (DECISIONS 373) | The institute names the partner that runs it; strict matching; each partner sees only what it runs. Institutes receiving from several partners and their Benefits received tab built (DECISIONS 375). Next: one enrolment per benefit; Also needs with a private tick; standing arrangements and Accept or Decline. |
| 19a | **UX pass** | Started 29/11/26 (DECISIONS 362 to 372, 376, 377) | Pop-up windows share one shape and are full-screen sheets on a phone; long page explanations fold under How this works; a toast after each action; sample tools only in a test organisation; the partner profile and project form split into sections, the gift window in two balanced columns; a ready invitation after adding a person (no email is sent by OUTCOMES); a forgotten password goes to an administrator, with an emailed reset still to build once email is set up; bigger tick boxes. Ongoing: keep applying the standards in the saved UI memory to each screen. |
| 19 | **Home and setup guide** | Built | All three doors (DECISIONS 359, 29/11/26): Set up (refreshed: the team, the templates, senders and messages), Work today (what needs a person, with counts) and See how it is going (five questions explained, opening the Dashboard). One wizard drawn by one file. Not built: remembering where a person was after a reload. |
| 20 | **Platform administration** | Built | Platform administrators kept apart from organisations, organisation switcher, platform console (organisations, features, people, health, activity), feature switches (new features ship OFF), test organisations with sample data, Users page behind its switch (DECISIONS 326 to 338). `modules/20-platform/README.md`. |
| 21 | **Sample world** | Built | An invented organisation, partners, gifts and a scenario, loadable only in test organisations (`docs/SAMPLE-WORLD.md`). |

## Later

| Module | What it does |
|---|---|
| **Donor feedback** | The templates, the report to the donor and the way back to the CRM. Agreed 29/11/26 (DECISIONS 350): templates are pasted HTML with a field catalogue, a CRM outbox, a hosted report page with an emailed code. Order: 1 templates and preview (**built 29/11/26, behind the switch Report templates**), 2 outbox record and file download (**rules and server built 29/11/26, DECISIONS 352, the Communications page built 29/11/26, behind the switch Communications outbox, now a Settings tab with a waiting count on Needs attention and Home, DECISIONS 353**), 3 hosted report page, 4 registered senders and sending rules (**built 29/11/26, DECISIONS 356, behind the same switch**), 5 sending from OUTCOMES (**built 29/11/26, DECISIONS 357, behind the same switch plus the organisation's own Sending switch**). |
| **Partner data capture** | Beneficiaries by CSV or one by one, mobile entry, approvals. |
| **CRM layer** | An OUTCOMES role for people arriving from the CRM button; they get the smaller of the two. Only matters once that button is live. |
| **Two-step sign-in** | For administrators and platform administrators. |
| **Staging database** | A separate Neon branch for trying changes before they reach MWF. Not yet agreed. |
| **Messages by email or text** | Partner reminders outside the inbox; messages to donors need the CRM channel. |
| **Platform console, more** | Suspend or delete an organisation from the console, health pages, editable roles. |
| **Report text for donors by rounds** | Repeating report rounds in the partner figures. |
| **Gift intention carried through** | Parked 05/12/26 (sector review). A gift's intention (Zakat, Sadaqah, restricted) travels with it to allocation, so a Zakat gift is only placed where it may be spent. |
| **Distribution record** | Parked 05/12/26. A signed list of who received what at one distribution (a muster roll), for outcomes delivered to many people at once. |
| **Fund position view** | Parked 05/12/26. For each fund: received, committed, delivered and still to deliver, in units and not in money (money stays in finance). |
| **Verified mark on the directory** | Parked 05/12/26. An organisation whose due diligence is current shows as verified to the organisations it works with. Builds on Governance. |
| **Follow my gift page** | Parked 05/12/26. A page a donor opens from their report to see the stages their gift went through. Builds on the hosted report page. |
| **Stock and logistics** | Parked 05/12/26. Goods in kind: what is held, where, and what went out. Outside the current scope. |

## Later to-do: reorganise the code by feature (agreed in principle, 24/11/26)

To do after the engine is finished. Not before, so a move does not collide with building.

- One folder per feature, not one file: `features/<feature>/` with `rules/` (pure functions, portable to Apex), `screens/`, `tests/` and a `README.md`, plus `platform/` and `shared/`.
- Split the big switches by feature too: the server's `handlers.ts` and the click and change handlers in `app/main.ts`.
- Rename the code's `Project` to `Partner` and `GiftProject` to `Project` in the same pass.
- Do it once, mechanically, one feature at a time, with the tests green after each. No behaviour change.

## Done: a layered flow chart that shows the rules and what each stage needs (25/11/26, built 28/11/26)

Built as DECISIONS 347 to 349. Kept here for the record. The original ask: improve the flow chart on the Workflows page with three layers (Flow, Rules, Needs), a card opened by clicking a stage, live Needs checks, and built or not built on each stage. Written from the recorded decisions and the workflow's own settings, so the chart and the system cannot disagree. This belongs with N6. Note: Confirmation, Review, Report and Feedback are now built; only the donor report is not.

## Quality and handover (28/11/26)

| Area | State | Notes |
|---|---|---|
| Tests | 2,042 passing | `npx vitest run`, with `npx tsc --noEmit`, `npm run build` and `npm run a11y` before every push. |
| Security | Hardened (DECISIONS 291, 295, 333, 334) | Headers and CSP, sign-in limit, cross-site refusal, partner isolation tested, no shared passphrase, hashed passwords, platform administrators kept apart. Open items in `docs/SECURITY.md`. |
| Accessibility | WCAG 2.2 AA clean on every staff page and window | `npm run a11y`. Next: a manual screen-reader pass; partner screens in the automated run. |
| Structure | `app/` grouped by feature | **29/11/26:** `app/main.ts` split from 1,652 to 78 lines (folders `app/session/`, `outcomes/`, `draw/`, `windows/`, `events/`), `app/gifts/gifts-page.ts` from 600 to 191, and `modules/00-platform/outcomes-handler.ts` from 579 to 59 (one file per feature in `modules/00-platform/outcomes/`, actions listed in `table.ts`), all with no change in behaviour. Over the 300 line alarm: 9 files (list in the 29/11/26 review below), to be split by subject when next worked on. |
| Performance | One large script | Next: load each page's code when first opened. |
| Structure guard | Built 29/11/26 | One subject per file, named for what it holds. `modules/21-standards/structure.test.ts` checks every file has a header and is listed in its folder's README (`npm run readmes` writes the tables), with 300 lines as an alarm only. Replaces the 200 line limit. |
| Repository | Own code only | Third-party design skills were moved out to the global Claude skills folder and removed from git (29/11/26). |
| Brand | Logo, icons, manifest (DECISIONS 292) | |
| Safety | Backup, restore and delete scripts with dry runs; separate test organisations | `scripts/db-*.mjs`, `docs/SAMPLE-WORLD.md`. |
| Waiting on a decision | The developers' answer on Salesforce versus alongside. (Agreements are built, and partner costs stay record only.) | |

## Review of everything built (29/11/26)

Checked: types clean, 1,636 tests pass, no audit findings, every file has its header, no em dash in our code or docs.

Open, in the order to do them:

1. **Split by subject** the files still over the 300 line alarm, when next worked on: `modules/07-beneficiaries/sample-setup.ts` (412), `modules/01e-crm-export-adapter/export-adapter.ts` (385), `modules/05-outcomes/outcomes.ts` (366), `modules/02-project-rules/categories.ts` (359), `modules/02-project-rules/workflows.ts` (339) and `modules/09-allocation/allocation.ts` (324). Done already: `app/main.ts`, `app/gifts/gifts-page.ts`, `modules/00-platform/outcomes-handler.ts`, `modules/06-projects/projects.ts`, `app/shared/pages.ts`, `modules/08-assignment/assignment.ts` (DECISIONS 402).
2. **Staging database** (a separate Neon branch) so Preview deployments stop sharing the live database. Not yet agreed.
3. **Donor report and feedback** (DECISIONS 350). Step 1, templates and preview, is built behind the switch Report templates. 29/11/26 (DECISIONS 351): a library of nine starter templates (four reports, three notes about payments and renewal, two for the end) is loaded with one button, and each workflow finds its report, reminder and feedback template by itself (a Template row on its Report and Feedback panels, with a drop-down to choose another). Step 2 (DECISIONS 352): the outbox of instructions and its file download, nothing sent. The pure rules are built (`modules/23-outbox`: what is due, the instruction record, CSV and JSON, the results upload, the Report step recorded once); the server actions (`obx-*`, with the daily run building the messages) are built, and both the server and the demo run one function, `request.ts`; the Communications page (tiles, list, open message with a sandboxed preview, download, mark, results upload, page addresses) is built in `app/communications/`. Checked 29/11/26 against the real server code in a headless browser: build, preview, download in both modes, mark sent (the Report step recorded once), results upload, no accessibility violations on the list or the open message. Today a person records that a report or feedback was sent. **Step 3 (DECISIONS 355, built 29/11/26): the hosted report page.** A donor opens `/r/<organisation>/<token>` (served from the outcomes function by a rewrite, no thirteenth function), proves it is them with the password from the message or an emailed code, and sees the report drawn from today's facts, with its phases and a Download as PDF that uses the browser's print. The link never expires; a wrong try is counted on the message (five in fifteen minutes lock it); staff see how often it was opened and can switch a link off, make a new one, or switch off every link of a donor; the timeline shows when the donor opened it. The password level works end to end; the emailed code is built behind a sender interface and waits for real email (step 5). Optional **Keep donor email** (off by default). **Step 4 (DECISIONS 356, built 29/11/26): registered senders and sending rules** (`modules/26-senders`, the card Who messages come from on Communications): sender addresses with a Confirmed tick, rules by kind and benefit that choose From, name shown, Reply-to and To (with variables), applied at download; unconfirmed senders and kinds with no rule are warnings, never blocks. **Step 5 (DECISIONS 357, built 29/11/26): sending from OUTCOMES** (`modules/27-email`, `modules/00-platform/mailer.ts`, the Email sending card): Microsoft 365 through Graph, app-only (DECISIONS 358, the recommended way for MWF) or an SMTP mail server, the secret held on the host under an EMAIL_ setting and never in OUTCOMES, a test email, Send by email (15 at a time, second press, Confirmed sender and kept donor email needed), messages marked Sent or Failed, the Report step recorded, and emailed codes for the report page. Left: a daily automatic send, bounce handling, a retry queue, photos, a generated PDF. **Parked 29/11/26:** the live test of sending. The Azure app is registered, but the client secret, the admin consent for Mail.Send, the mailbox restriction and the EMAIL_PASSWORD setting on Vercel are not done yet (steps in docs/SERVER-SETUP.md). Nothing in the live app sends email until they are.
4. Small gaps already listed above: a partner view of a shared outcome as one line, Agreements in the demo, reminders for approvals and agreements that wait a long time.

## History of a gift, a beneficiary and an outcome (29/11/26, DECISIONS 353)

Built: one timeline (`modules/24-timeline`) from the records and the change log, shown as a History tab in the gift window and the beneficiary window (DECISIONS 354, asked for when the tab is first opened) and as a History window for an outcome (from the Outcomes page), with a stage filter, links to open what an event is about, and who took each step. The server reads the logged changes of a few keys only (`GET /api/outcomes?history=`). Checked against the real server code in a headless browser. A partner has its own History tab on its gift details and on a beneficiary it gave (DECISIONS 354, built from its own slice, no person named, no donor, no communications). Not built: "the donor opened the report", which comes with the hosted report page (step 3 of decision 350), and a partner History on an outcome.


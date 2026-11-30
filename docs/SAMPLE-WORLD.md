# The sample world

Invented data to test everything as built (DECISIONS 329). Safe to commit and share: donors are "Sample Supporter A" to "N", partners and beneficiaries are marked Sample, and nothing real is used.

## What it is

Three parts, loaded in this order:

1. **The gifts** (`samples/world/`): three CRM Export Centre files made by `scripts/make-sample-world.mjs`: Donation lines (65 lines), Catalogue (9 items) and Recurring plans (16). Dates are counted back from one day, so the gifts are of every age. After a few weeks, make them again: `node scripts/make-sample-world.mjs` (today) or `node scripts/make-sample-world.mjs 2026-12-15`.
2. **The sample setup** (Settings, Organisation, Load sample setup): partners, projects with clusters, beneficiaries, households and enrolments. This is the existing sample, built from the items that exist.
3. **The sample scenario** (Settings, Organisation, Load sample scenario): the records of a working organisation, dated back from today.

## Safe for your own setup (DECISIONS 330)

- **Back up first.** `node --env-file=.env.local scripts/db-backup.mjs --org mwf` saves your setup and records to `real-data/` (kept out of git). `scripts/db-restore-config.mjs` puts the setup back. The setup is the workflows and their settings, the benefit connections and types, partners, projects, rules and automatic settings.
- **Remove all data** (`db-reset-records.mjs`) clears only the records (register, enrolments, assignments, allocations, answers, steps). It does not clear the setup or the gifts.
- **Uploading the world files** adds sample gifts beside the real ones. An upload counts as a complete read for its dates, so real gifts paid in that window and not in the files are flagged "no longer in the CRM feed" and held for review. Nothing is deleted. Restore them from Needs attention, or test on a separate database.
- **Add the standard workflows** only adds the ones that are missing. It never replaces yours.
- **Load sample scenario** touches only the sample gifts. It does not change your real gifts, records, workflows, benefit connections, days to fulfil or automatic settings. To see the report loop, moving and reminders at work, switch them on yourself on Workflows and Rules (they are settings, so you can).
- **Best of all: a separate test organisation** (below), so nothing real is near it.

## The sandbox (DECISIONS 372)

In a sandbox, Settings, Organisation: **Load sample setup** brings the gifts and workflows with it, then **Load sample scenario**. No files to upload (DECISIONS 374). To make a sandbox: `node --env-file=.env.local scripts/db-copy-setup.mjs --from mwf --to sandbox --sandbox --yes`. Then a platform administrator opens `sandbox` from the account menu, adds people on the Users page, uploads the files in `samples/world/` and loads the sample setup and scenario.

## A separate test organisation (DECISIONS 331)

Everything OUTCOMES keeps is kept by organisation, so a second organisation, `mwf-test`, has its own setup, gifts and records, apart from the real one. It runs on the same site and database.

1. Copy your rules and configuration into it: `node --env-file=.env.local scripts/db-copy-setup.mjs --from mwf --to mwf-test` (a dry run), then add `--yes`. It copies the workflows and their settings, the benefit connections and types, the days to fulfil, the rules and the automatic settings. It copies no gifts, records, partners, projects or accounts, and it sets the test organisation to take uploaded files, so it can never read the real CRM.
2. Make a first administrator for it: `node --env-file=.env.local scripts/create-account.mjs --org mwf-test --email you@example.org --name "Your Name"` (it asks for the password with hidden typing). Or sign in as a platform administrator and switch to `mwf-test` from the account menu, which needs no account of its own. A red badge says TEST ORGANISATION.
3. Upload the files in `samples/world/`, set up the workflows (already copied, so just apply them to the gifts), load the sample setup and the sample scenario.

Your real organisation is never touched. If you want a different copy of your setup later, run the copy again.

## To reload from nothing

1. Remove all data.
2. Data, Upload files: add the three files from `samples/world/` together.
3. Workflows: Add the standard workflows, then suggest them from the item names, then apply them to the gifts.
4. Settings, Organisation: Load sample setup, then Load sample scenario.
5. Open Home. The setup guide should show every step done.

## What each part gives you to look at

| Gifts | Covers |
|---|---|
| Orphan sponsorship, 8 plans | new, mid-way, paused, cancelled, a payment overdue past the grace days, a plan that runs until cancelled |
| Hifz sponsorship, 3 plans | a second sponsorship workflow |
| Aalim scholarship, 2 plans of 12 | one has finished its term (completed), one is part-way |
| Small pump, 6 one-off gifts | ages from 3 to 130 days: fresh, on pace, behind and past the time |
| Large pump, 2 plans of 4 | one fully paid, one waiting for its last payments (not started) |
| Build a home, 1 plan of 6 | fully paid long ago |
| Family startup, camp | gifts where the gift comes first |
| General donation | needs no feedback, so it is left out |

| Scenario | Covers |
|---|---|
| Assignments dated 2 to 60 days ago | fresh, due soon, late for an answer |
| Answers | on time, late, refused (with a reason) and missing |
| Allocations and steps | complete, work sent back at review, waiting for review, late on a phase, not started |
| A partner's inbox | a new batch, a reminder, a late notice, a gift moved away, work sent back |
| Priority | one gift |

## Things to try after loading

- Home: the setup guide, and its steps ticked.
- Dashboard: the journey with Reviewed, the age chart, trends and the review tiles.
- Rules: set Days after the deadline on a workflow (for example 5), then Run now. An unanswered gift past its days moves, and reminders go to the partners' inboxes.
- Progress: open a row, review it, reject one with a reason.
- Sign in as a sample partner (Settings, Organisation, test sign-ins): the bell, the dashboard and the sent-back note.
- Workflows: the loop on a sponsorship, and the fulfilled stage.

Remove sample scenario clears only the assignments, answers, allocations, steps and messages of the sample gifts. Everything else stays.

## Taking the samples away again (DECISIONS 335)

- **The six "Sample" partners in "Look at the app as a partner"** are the sample setup's partners, in your real organisation. On Settings, Organisation: first **Remove sample scenario** (if you loaded it), then **Remove sample data**. That removes exactly the sample partners, projects, clusters, beneficiaries and enrolments, and anything assigned to them. Your own partners and records are not touched.
- **An organisation you do not want, such as `demo`** (it shows in the platform administrator's switcher): `node --env-file=.env.local scripts/db-delete-org.mjs --org demo` is a dry run that counts what would go; then add `--confirm demo --yes`. It will not delete `mwf` or the platform place. It cannot be undone.

## Sample data only in a test organisation (DECISIONS 337)

Loading the sample setup or the sample scenario now works only in an organisation marked **Test**. Make one in Platform settings (Make an organisation, kind Test), or mark an existing organisation as Test in its Details. Removing sample data works anywhere. The platform console shows each organisation's kind.

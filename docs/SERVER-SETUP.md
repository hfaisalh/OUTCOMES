# Server setup

The server parts run as Vercel functions in `api/` (the logic is in `modules/00-platform/`). Settings are environment variables, set in Vercel and never committed.

| Variable | What it is | Status |
|---|---|---|
| `LAUNCH_SECRET` | Shared with the CRM. Signs the launch token (`docs/LAUNCH-SPEC.md`) | Set. A copy is in `.secrets/launch-secret.txt` on the laptop that set it (not in git). Give it to the CRM developers by a private channel |
| `SESSION_SECRET` | Only OUTCOMES. Signs the session cookie | Set |
| `CRON_SECRET` | Lets Vercel's scheduled job call `/api/pickup` | Set |
| `DATABASE_URL` | The Postgres database (Neon, set through the Vercel integration) | Set. The page says whether storage is the database or temporary |
| `DEMO_LOGIN` | Test sign-in for the pretend CRM (Module 1d). Set to `1` on a protected test server only | Remove it to switch the test sign-in off |
| `KEYS_SECRET` | Optional. What CRM keys are locked with in the database. Without it `SESSION_SECRET` is used | Not set |

## Add the database
1. Accept the Neon terms at `https://vercel.com/hfaisalh/~/integrations/accept-terms/neon?source=cli` (a legal step only the account owner can do).
2. `vercel integration add neon --name outcomes-db`
3. `vercel env pull .env.local` then `npm run db:init` (creates the tables in `sql/001_init.sql`).
4. `vercel deploy --prod`

## Saved real data (DECISIONS 43)
1. Make the first platform administrator from your computer: `vercel env pull .env.local --environment=production`, then `node --env-file=.env.local scripts/create-account.mjs --org platform --email you@example.org --name "Your Name"` (it asks for the password with hidden typing). There is no passphrase (DECISIONS 334).
2. Create the audit table: `vercel env pull .env.local` then `npm run db:init` (safe to run again, it only adds what is missing).
3. Open `/app/`, sign in as the owner on the Work orders page, then choose the three CRM export files and press Load. Work orders and an audit record are saved. Come back later and load fresh exports: the Audit page shows what changed since the last import.

## Connect an organisation's CRM (DECISIONS 467, 468)
The CRM developer gives an address and two keys: one to read, one to report back. Nothing is set on the host for this.

1. **In OUTCOMES**, signed in as a platform administrator and switched to the organisation: Data, CRM connection, "Read the CRM directly". Type the address, paste the read key and (optionally) the report-back key, and save. The keys are locked before they are saved and are never shown again.
2. Press **Test the connection**. It asks the CRM for its schema and five rows, shows what passed, and saves nothing.
3. Press **Run pickup now** to read the gifts. The scheduled job then runs daily at 03:00 UTC (the free Vercel plan allows once a day).

An organisation that reads its CRM directly does not accept uploaded CRM files. To go back, empty the address and save.

Keys are locked with `KEYS_SECRET` if that variable is set, else with `SESSION_SECRET`. Changing that secret means typing the keys again.

## Send email from OUTCOMES (DECISIONS 357, 358)
### Microsoft 365 through Graph (recommended for MWF)
OUTCOMES signs in as an Azure app and sends as one mailbox. Nothing about a person's password is involved.
1. **Make the mailbox.** In the Microsoft 365 admin center, make a shared mailbox such as reports@yourdomain (a shared mailbox needs no licence). This is the address donors see.
2. **Register the app.** In the Microsoft Entra admin center: App registrations, New registration, one organisation only. Copy the Application (client) ID and the Directory (tenant) ID.
3. **Make a secret.** In the app: Certificates and secrets, New client secret. Copy the Value at once (it is shown once). Note when it expires (24 months at most) and put a reminder in a calendar, because sending stops the day it expires.
4. **Allow sending.** In the app: API permissions, Add a permission, Microsoft Graph, Application permissions, Mail.Send, then Grant admin consent.
5. **Restrict it to the one mailbox. Do not skip this.** Without it the app could send as anyone in the organisation. In Exchange Online PowerShell: make a mail-enabled security group holding only the reports mailbox, then `New-ApplicationAccessPolicy -AppId <client id> -PolicyScopeGroupId <group address> -AccessRight RestrictAccess -Description "OUTCOMES"`, then check with `Test-ApplicationAccessPolicy -AppId <client id> -Identity reports@yourdomain` (it should say Granted) and with another mailbox (Denied). Microsoft's newer RBAC for Applications in Exchange Online does the same job, and you may use it instead. A change can take up to an hour to apply.
6. **Put the secret on the host.** `vercel env add EMAIL_PASSWORD production` (or any name starting with EMAIL_), paste the secret, then redeploy. Never type it into OUTCOMES or send it in chat.
7. **In OUTCOMES**, Settings, Communications: choose Microsoft 365, enter the tenant ID and client ID and the name of the secret setting, switch Sending on, Save. The card should say Ready.
8. **Register the sender.** Under Who messages come from, add a sender whose address is exactly the mailbox, and tick Confirmed.
9. Press Send a test email, then use Send by email on the Communications page (15 at a time).

### A mail server (SMTP)
Choose A mail server (SMTP) and enter the host, port (587, or 465 with Secure connection), user name and the name of the password setting. Add the password on the host as in step 6. Microsoft 365 is phasing out password sign-in for SMTP, so prefer Graph there.

### For both
Ask your provider to set up SPF, DKIM and DMARC for the sender's domain, or mail lands in spam. Sending is manual, 15 messages at a time.

## Start an organisation afresh (DECISIONS 361)
1. `node --env-file=.env.local scripts/db-backup-all.mjs --org <code>` saves everything to real-data/ (git-ignored: it holds beneficiary data, never commit or email it).
2. A dry run: `node --env-file=.env.local scripts/db-flush-org.mjs --org <code> --backup real-data/<the file>` counts what would go and checks the backup matches.
3. To flush: the same with `--confirm <code> --yes`.
4. To undo: `node --env-file=.env.local scripts/db-restore-all.mjs --file real-data/<the file> --yes`.

## Rules the server keeps
- The organisation always comes from the signed session, never from the request.
- Each endpoint checks the permission. A launch token works once.
- With no secrets set the server answers 503 instead of accepting anyone.
- The CRM token is never stored in the database or sent to the page.
- The mail server password or Azure secret is never stored in the database or sent to the page: only the name of the host setting that holds it is saved, and it must start with EMAIL_.

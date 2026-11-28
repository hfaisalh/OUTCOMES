/**
 * db-delete-org.mjs
 *
 * What it does: deletes ONE organisation completely (DECISIONS 335): its setup, gifts, audits, change log and every record. It is for removing a sample or test organisation such as `demo`, so it does not appear in the platform administrator's switcher any more.
 * Who runs it: a developer, on purpose. It is a dry run that only counts what would go:
 *   node --env-file=.env.local scripts/db-delete-org.mjs --org demo
 * To delete, say the organisation twice, so a slip cannot delete the wrong one:
 *   node --env-file=.env.local scripts/db-delete-org.mjs --org demo --confirm demo --yes
 * Rules: it will not delete `mwf` or the reserved platform place `_platform`, whatever is typed. It cannot be undone, so run scripts/db-backup.mjs --org <the organisation> first if there is anything you might want.
 * Depends on: @neondatabase/serverless.
 */
import { neon } from "@neondatabase/serverless";

const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : "");
const org = arg("--org");
const confirm = arg("--confirm");
const yes = process.argv.includes("--yes");
const PROTECTED = ["mwf", "_platform"];
const TABLES = ["work_orders", "review", "runs", "audits", "triage", "change_log", "beneficiaries", "enrolments", "assignments", "allocations", "stock", "confirmations", "progress", "org_config"];

if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set. Pull it first: vercel env pull .env.local --environment=production"); process.exit(1); }
if (!org) { console.error("Say which organisation: --org <short code>, for example --org demo"); process.exit(1); }
if (PROTECTED.includes(org)) { console.error(`${org} is protected and cannot be deleted by this command.`); process.exit(1); }

const sql = neon(process.env.DATABASE_URL);
if (!(await sql.query("SELECT 1 FROM org_config WHERE org = $1", [org])).length) { console.error(`No organisation called ${org} was found.`); process.exit(1); }
console.log(`Organisation: ${org}${yes && confirm === org ? "" : " (dry run: nothing is deleted)"}`);
for (const t of TABLES) console.log(`  ${t}: ${(await sql.query(`SELECT count(*)::int AS n FROM ${t} WHERE org = $1`, [org]))[0].n} rows`);
if (yes && confirm === org) {
  for (const t of TABLES) await sql.query(`DELETE FROM ${t} WHERE org = $1`, [org]);
  console.log(`${org} was deleted. It no longer appears in the platform administrator's switcher.`);
} else if (yes) {
  console.log(`To delete, repeat the organisation: --confirm ${org}`);
} else {
  console.log(`To delete: add --confirm ${org} --yes`);
}

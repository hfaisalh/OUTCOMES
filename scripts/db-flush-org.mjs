/**
 * db-flush-org.mjs
 *
 * What it does: starts one organisation afresh (DECISIONS 361) while keeping its setup and its logins. It empties the gifts, audits, held changes, the beneficiary register, enrolments, assignments, allocations, confirmations, progress and the whole change log, and clears from the saved setup the partners, projects, outcomes, ID counters, messages, kept donor emails and the other records (scripts/lib/flush-plan.mjs lists them). It writes one line to the new change log saying it happened.
 * Who runs it: a developer, on purpose, in this order. 1) `node --env-file=.env.local scripts/db-backup-all.mjs --org mwf` 2) a dry run: `node --env-file=.env.local scripts/db-flush-org.mjs --org mwf --backup real-data/<the file>` 3) to flush: the same with `--confirm mwf --yes`. It cannot be undone except from that backup: `scripts/db-restore-all.mjs`.
 * Rules: it refuses to run without a backup file made just before that matches the database exactly (the same setup version and the same number of rows in every table), so the backup it points to really can put everything back. It refuses the platform place. It stops on a setting it does not know.
 * Depends on: @neondatabase/serverless and scripts/lib/flush-plan.mjs.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { CLEAR_TABLES, flushedConfig, stable } from "./lib/flush-plan.mjs";

const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : "");
const org = arg("--org"), backupFile = arg("--backup"), confirm = arg("--confirm"), yes = process.argv.includes("--yes");
const stop = (m) => { console.error(m); process.exit(1); };
if (!process.env.DATABASE_URL) stop("DATABASE_URL is not set. Pull it first: vercel env pull .env.local --environment=production");
if (!org) stop("Say which organisation: --org <short code>, for example --org mwf");
if (org === "_platform") stop("The platform place cannot be flushed.");
if (!backupFile) stop("Say which backup: --backup real-data/<the file>. Make one first with scripts/db-backup-all.mjs.");

const sql = neon(process.env.DATABASE_URL);
const cfg = (await sql.query("SELECT config, version FROM org_config WHERE org = $1", [org]))[0];
if (!cfg) stop(`No setup was found for ${org}.`);
const plan = flushedConfig(cfg.config);
if (plan.unknown.length > 0) stop(`These settings are not sorted into kept or cleared, so nothing was done: ${plan.unknown.join(", ")}. Add them to scripts/lib/flush-plan.mjs first.`);

// The backup must be a full backup of this organisation and match the database now.
const backup = JSON.parse(readFileSync(backupFile, "utf8"));
const live = {};
for (const t of CLEAR_TABLES) live[t] = (await sql.query(`SELECT count(*)::int n FROM ${t} WHERE org = $1`, [org]))[0].n;
const problems = [];
if (backup.kind !== "outcomes-full-backup" || backup.org !== org) problems.push(`the file is not a full backup of ${org}`);
else {
  if (backup.org_config.version !== Number(cfg.version) || stable(backup.org_config.config) !== stable(cfg.config)) problems.push(`the setup changed since the backup (backup version ${backup.org_config.version}, now ${cfg.version})`);
  for (const t of CLEAR_TABLES) if (backup.tables[t].length !== live[t]) problems.push(`${t} has ${live[t]} rows now but the backup has ${backup.tables[t].length}`);
}

console.log(`Organisation: ${org}${yes ? "" : " (dry run: nothing is removed)"}`);
console.log("Rows that would be removed:");
for (const t of CLEAR_TABLES) console.log(`  ${t}: ${live[t]}`);
console.log("Cleared from the saved setup:");
for (const c of plan.cleared) console.log(`  ${c.key}: ${c.count}`);
console.log(`Kept: ${Object.keys(plan.config).length} settings (workflows, benefits, rules, outcome types, templates, features, logins, the CRM connection and the outbox's senders).`);
console.log(problems.length ? `BACKUP PROBLEM: ${problems.join("; ")}. Make a fresh backup and try again.` : `Backup ${backupFile} matches the database exactly.`);
if (!yes) process.exit(problems.length ? 1 : 0);
if (problems.length) process.exit(1);
if (confirm !== org) stop(`To flush, say the organisation again: --confirm ${org} --yes`);

// The setup first (so a screen left open is told to reload), then the tables.
const saved = await sql.query("UPDATE org_config SET config = $1::jsonb, version = version + 1 WHERE org = $2 AND version = $3 RETURNING version", [JSON.stringify(plan.config), org, cfg.version]);
if (saved.length === 0) stop("The setup was saved by someone else just now. Nothing was changed. Run the backup again.");
for (const t of CLEAR_TABLES) { await sql.query(`DELETE FROM ${t} WHERE org = $1`, [org]); console.log(`  emptied ${t}`); }
const left = [];
for (const t of CLEAR_TABLES) { const n = (await sql.query(`SELECT count(*)::int n FROM ${t} WHERE org = $1`, [org]))[0].n; if (n > 0) left.push(`${t}: ${n}`); }
await sql.query("INSERT INTO change_log (org, at, by, action, section, key, change, record) VALUES ($1, now(), 'database script', 'org-flush', 'organisation', '', 'removed', $2::jsonb)", [org, JSON.stringify({ rowsRemoved: live, settingsCleared: plan.cleared, backup: backupFile.split("/").pop() })]);
console.log(left.length ? `NOT EMPTY: ${left.join(", ")}` : "Done. The organisation is empty and its setup and logins are kept.");
console.log("To undo: node --env-file=.env.local scripts/db-restore-all.mjs --file " + backupFile + " --yes");

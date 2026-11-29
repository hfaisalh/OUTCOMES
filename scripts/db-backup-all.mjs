/**
 * db-backup-all.mjs
 *
 * What it does: saves EVERYTHING one organisation holds in the database to one file (DECISIONS 361): its saved setup, every gift, every record, the audits, the held changes and the whole change log. It is the backup a flush needs, and scripts/db-restore-all.mjs can put all of it back. (db-backup.mjs saves only the setup and the records.)
 * Who runs it: a developer, on purpose: `node --env-file=.env.local scripts/db-backup-all.mjs --org mwf`. It only reads. The file goes to real-data/ (kept out of git) because it holds beneficiary data: never commit it, never email it.
 * Depends on: @neondatabase/serverless and scripts/lib/flush-plan.mjs (the list of tables).
 */
import { neon } from "@neondatabase/serverless";
import { chmodSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { CLEAR_TABLES } from "./lib/flush-plan.mjs";

const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : "");
const org = arg("--org");
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set. Pull it first: vercel env pull .env.local --environment=production"); process.exit(1); }
if (!org) { console.error("Say which organisation: --org <short code>, for example --org mwf"); process.exit(1); }

const sql = neon(process.env.DATABASE_URL);
const cfg = (await sql.query("SELECT config, version FROM org_config WHERE org = $1", [org]))[0];
if (!cfg) { console.error(`No setup was found for ${org}.`); process.exit(1); }
const backup = { kind: "outcomes-full-backup", org, savedAt: new Date().toISOString(), org_config: { version: Number(cfg.version), config: cfg.config }, tables: {} };
for (const t of CLEAR_TABLES) backup.tables[t] = await sql.query(`SELECT * FROM ${t} WHERE org = $1${t === "change_log" ? " ORDER BY id" : ""}`, [org]);

mkdirSync("real-data", { recursive: true });
const file = `real-data/${org}-full-${backup.savedAt.replace(/[:.]/g, "-")}.json`;
writeFileSync(file, JSON.stringify(backup));
chmodSync(file, 0o600);

// Check the file by reading it back, so a backup that cannot be read is found now and not later.
const back = JSON.parse(readFileSync(file, "utf8"));
const same = CLEAR_TABLES.every((t) => back.tables[t].length === backup.tables[t].length) && back.org_config.version === backup.org_config.version;
console.log(`Saved ${file} (${Math.round(statSync(file).size / 1024)} KB), read back ${same ? "and it matches" : "BUT IT DOES NOT MATCH"}.`);
console.log(`  setup: version ${backup.org_config.version}, ${Object.keys(backup.org_config.config).length} settings`);
for (const t of CLEAR_TABLES) console.log(`  ${t}: ${backup.tables[t].length} rows`);
if (!same) process.exit(1);
console.log("To put it all back: node --env-file=.env.local scripts/db-restore-all.mjs --file " + file + " (a dry run first; add --yes to do it).");

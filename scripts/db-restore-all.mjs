/**
 * db-restore-all.mjs
 *
 * What it does: puts back everything a file made by scripts/db-backup-all.mjs holds (DECISIONS 361): the saved setup, the gifts, every record and the change log, for the organisation named in the file. It first removes what the organisation holds now in those tables, so after it the organisation is exactly as it was when the backup was made.
 * Who runs it: a developer, on purpose, to undo a flush or any other mistake: `node --env-file=.env.local scripts/db-restore-all.mjs --file real-data/<the file>`. A dry run that only counts; add --yes to do it. It can be run again if it stops part way.
 * Depends on: @neondatabase/serverless and scripts/lib/flush-plan.mjs.
 */
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { CLEAR_TABLES } from "./lib/flush-plan.mjs";

const arg = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : "");
const file = arg("--file"), yes = process.argv.includes("--yes");
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set. Pull it first: vercel env pull .env.local --environment=production"); process.exit(1); }
if (!file) { console.error("Say which file: --file real-data/<the backup>"); process.exit(1); }
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.kind !== "outcomes-full-backup" || !backup.org || !backup.tables || !backup.org_config) { console.error("That file is not a full backup made by db-backup-all.mjs."); process.exit(1); }
const org = backup.org;
if (org === "_platform") { console.error("The platform place is not restored by this script."); process.exit(1); }

const sql = neon(process.env.DATABASE_URL);
console.log(`Backup of ${org}, saved ${backup.savedAt}${yes ? "" : " (dry run: nothing is changed, add --yes to do it)"}`);
for (const t of CLEAR_TABLES) {
  const now = (await sql.query(`SELECT count(*)::int n FROM ${t} WHERE org = $1`, [org]))[0].n;
  console.log(`  ${t}: ${now} rows now, ${backup.tables[t].length} in the backup`);
}
console.log(`  setup: version ${backup.org_config.version} in the backup`);
if (!yes) process.exit(0);

// Which columns hold JSON, so a value that is an object is sent as JSON.
async function jsonColumns(t) {
  const r = await sql.query("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND data_type = 'jsonb'", [t]);
  return new Set(r.map((x) => x.column_name));
}
for (const t of CLEAR_TABLES) {
  await sql.query(`DELETE FROM ${t} WHERE org = $1`, [org]);
  const rows = backup.tables[t];
  if (rows.length === 0) continue;
  const cols = Object.keys(rows[0]), json = await jsonColumns(t);
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100), params = [];
    const values = batch.map((row) => `(${cols.map((c) => { params.push(json.has(c) ? JSON.stringify(row[c]) : row[c]); return json.has(c) ? `$${params.length}::jsonb` : `$${params.length}`; }).join(", ")})`).join(", ");
    await sql.query(`INSERT INTO ${t} (${cols.map((c) => `"${c}"`).join(", ")}) VALUES ${values}`, params);
  }
  console.log(`  restored ${t}: ${rows.length}`);
}
await sql.query("SELECT setval(pg_get_serial_sequence('change_log', 'id'), (SELECT COALESCE(MAX(id), 1) FROM change_log))");
// The setup comes back with a newer version than the one now saved, so a screen left open is told to reload and never saves over it.
const now = (await sql.query("SELECT version FROM org_config WHERE org = $1", [org]))[0];
const version = Math.max(Number(now?.version ?? 0), Number(backup.org_config.version)) + 1;
await sql.query("INSERT INTO org_config (org, config, version) VALUES ($1, $2::jsonb, $3) ON CONFLICT (org) DO UPDATE SET config = EXCLUDED.config, version = EXCLUDED.version", [org, JSON.stringify(backup.org_config.config), version]);
console.log(`Restored the setup (saved as version ${version}). Everything is back as it was on ${backup.savedAt}.`);

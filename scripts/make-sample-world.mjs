/**
 * make-sample-world.mjs
 *
 * What it does: writes the invented "sample world" (DECISIONS 329): three CRM Export Centre files (Donation lines, Catalogue, Recurring plans) in samples/world/, with every date counted back from one day, so the gifts are of every age and plans are in every state. Upload them on Data > Upload files, like real exports.
 * Who calls it: a person, when the dates have gone stale: `node scripts/make-sample-world.mjs 2026-11-28` (the day gifts are counted back from; today when left out). The tests read the files already written.
 * What it covers: sponsorships that run until cancelled (new, mid-way, paused, cancelled, a payment overdue past the grace days), a limited scholarship (one finished its term), pumps paid once and in instalments (fully paid and waiting for the last payment), a home paid in six, livelihood and camp gifts, and a general gift that needs no feedback. Everything is invented: donors are "Sample Supporter" and nothing real is used.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { sampleWorldTables } from "../modules/07-beneficiaries/sample-world.ts"; // Node reads TypeScript itself (version 23 or later)

const day = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\n") + "\n";
const { lines, catalogue, plans } = sampleWorldTables(day);

mkdirSync(new URL("../samples/world/", import.meta.url), { recursive: true });
const out = (name, rows) => writeFileSync(new URL(`../samples/world/${name}`, import.meta.url), csv(rows));
out("export-donation-lines.csv", lines); out("export-catalogue.csv", catalogue); out("export-recurring-plans.csv", plans);
console.log(`Wrote ${lines.length - 1} donation lines, ${plans.length - 1} plans and ${catalogue.length - 1} items to samples/world/, counted back from ${day}.`);

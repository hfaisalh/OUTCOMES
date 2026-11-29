/**
 * readme-files.mjs
 *
 * What it does: keeps the "Files" table in each folder's README.md up to date, so anyone can see which file holds what (CLAUDE.md rule 9). It reads the first sentence of each file's header ("What it does") and writes the table between two markers; the rest of the README is never touched.
 * Who calls it: `npm run readmes`, by hand after adding, renaming or removing a file. The structure test (modules/21-standards/structure.test.ts) fails when a file is missing from its table. Depends on: Node 22 or later, no packages.
 * Data flow: every folder under app/, modules/ and api/ that holds source files -> its README.md (created with a short title if missing).
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const START = "<!-- files:start (made by npm run readmes, do not edit between the markers) -->";
const END = "<!-- files:end -->";

// --- Find the folders that hold source files ---
function folders(dir) {
  const out = [];
  const names = readdirSync(dir);
  if (names.some((n) => /\.ts$/.test(n) && !/\.test\.ts$/.test(n) && statSync(path.join(dir, n)).isFile())) out.push(dir);
  for (const n of names) { const p = path.join(dir, n); if (n !== "node_modules" && statSync(p).isDirectory()) out.push(...folders(p)); }
  return out;
}

// --- The first sentence of a file's header ---
function summary(file) {
  const head = readFileSync(file, "utf8").slice(0, 2500);
  const block = head.match(/\/\*\*([\s\S]*?)\*\//)?.[1] ?? "";
  const lines = block.split("\n").map((l) => l.replace(/^\s*\*\s?/, "").trim()).filter(Boolean);
  const text = lines.join(" ");
  const m = text.match(/What it does:\s*(.+?)(?:\.\s|\.$|$)/i);
  let s = (m?.[1] ?? lines.find((l) => !/^[\w.-]+\.(ts|mjs)$/.test(l)) ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  if (s.length > 160) s = s.slice(0, 157).replace(/\s\S*$/, "") + "...";
  return s;
}

// --- Write the table ---
let changed = 0;
for (const dir of ["app", "modules", "api"].flatMap((d) => (existsSync(path.join(root, d)) ? folders(path.join(root, d)) : []))) {
  const files = readdirSync(dir).filter((n) => /\.ts$/.test(n) && !/\.test\.ts$/.test(n)).sort();
  const table = [START, "## Files", "", "| File | What it holds |", "|---|---|", ...files.map((f) => `| ${f} | ${summary(path.join(dir, f))} |`), END].join("\n");
  const readme = path.join(dir, "README.md");
  let text = existsSync(readme) ? readFileSync(readme, "utf8") : `# ${path.relative(root, dir)}\n\nWhere things are in this folder. Each file's own header says what it does, who calls it and what it depends on.\n`;
  const a = text.indexOf(START), b = text.indexOf(END);
  text = a >= 0 && b > a ? text.slice(0, a) + table + text.slice(b + END.length) : text.replace(/\s*$/, "\n\n") + table + "\n";
  if (!existsSync(readme) || readFileSync(readme, "utf8") !== text) { writeFileSync(readme, text); changed++; }
}
console.log(`READMEs updated: ${changed}`);

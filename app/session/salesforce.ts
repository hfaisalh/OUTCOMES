/**
 * salesforce.ts
 *
 * What it does: the state of the Salesforce upload and what it does: read the chosen files, work out the preview, load it, or take it out again (DECISIONS 386).
 * Who calls it: app/events/salesforce-events.ts and app/draw/page-body.ts. Depends on: the preset, the saved work orders, the import call and the redraw.
 * Data flow: files read in this browser; only the feed rows (no contact details) are sent to the saved data.
 */

import { parseCsv, toRecords } from "../../modules/01-data-mapping/csv";
import { packFeed } from "../../modules/01e-crm-export-adapter/compact";
import { adaptSalesforce, SKIP } from "../../modules/28-salesforce-import/adapter";
import { recogniseFiles, type SfFiles } from "../../modules/28-salesforce-import/files";
import { draw } from "../draw/draw";
import { finderUi, resetFinder } from "./donor-finder";
import { importFeed } from "../shared/api";
import type { SfUi } from "../setup/salesforce-card";
import { state } from "../state";
import { paint } from "./load-files";
import { reloadLive } from "./live";

let files: SfFiles | null = null;
export const sfGifts = (): Record<string, string>[] => files?.gifts ?? [];
export const sfUi: SfUi = { from: "2026-01-01", includeWebsite: false, includeLookalikes: false, includeUnsure: false, names: [], problems: [], result: null, benefitAs: {}, sameDonors: [], busy: "", note: "", saved: 0, tab: "", confirm: "" };

// --- Remembering what each benefit became (DECISIONS 388) ---
// Saved with the organisation at each load, and in this browser as each choice is made, so a refresh loses nothing.
const store = (): string => `outcomes-sf-choices:${state.me?.org ?? ""}`;
const typed = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(store()) ?? "{}") as Record<string, string>; } catch { return {}; } };
export function choose(benefit: string, item: string): void {
  sfUi.benefitAs = { ...sfUi.benefitAs, [benefit]: item };
  try { localStorage.setItem(store(), JSON.stringify({ ...typed(), [benefit]: item })); } catch { /* not kept this time */ }
}

// Rule (DECISIONS 465): every benefit still waiting for an answer is marked as owing no delivery, in one press.
export function skipTheRest(): void {
  for (const b of sfUi.result?.benefits ?? []) if (b.ask && b.chosen === "") choose(b.benefit, SKIP);
}

// The screen as it should be drawn now.
export const sfView = (): SfUi => ({ ...sfUi, saved: state.workOrders.filter((w) => w.source === "salesforce").length, finder: finderUi });

// Works the preview out again from the files already read. Nothing is sent.
export function recompute(): void {
  sfUi.result = files && files.gifts.length > 0
    ? adaptSalesforce(files, state.workOrders, { today: new Date().toISOString().slice(0, 10), from: sfUi.from, benefitAs: sfUi.benefitAs, sameDonors: sfUi.sameDonors, includeWebsite: sfUi.includeWebsite, includeLookalikes: sfUi.includeLookalikes, includeUnsure: sfUi.includeUnsure, rules: state.payRules, catalogue: state.itemCatalogue })
    : null;
}

async function busy(text: string): Promise<void> {
  sfUi.busy = text;
  draw();
  await paint();
}

export async function readSalesforce(chosen: File[]): Promise<void> {
  sfUi.note = "";
  sfUi.result = null;
  resetFinder();
  try {
    const parsed = [];
    for (const f of chosen) {
      await busy(`Reading ${f.name}`);
      parsed.push(toRecords(parseCsv((await f.text()).replace(/^﻿/, ""))).records);
    }
    await busy("Checking every line...");
    files = recogniseFiles(parsed);
    sfUi.benefitAs = { ...state.sfChoices, ...typed() };
    sfUi.sameDonors = [];
    sfUi.names = chosen.map((f) => f.name);
    sfUi.problems = files.problems;
    recompute();
  } catch (e) {
    sfUi.problems = [`The files could not be read: ${e instanceof Error ? e.message : "unknown error"}`];
  } finally {
    sfUi.busy = "";
    draw();
  }
}

export async function loadSalesforce(): Promise<void> {
  const r = sfUi.result;
  if (!r || r.rows.length === 0) return;
  await busy(`Saving ${r.rows.length} gifts. This can take a minute.`);
  const res = await importFeed(packFeed(r.rows), "Salesforce files", [`Salesforce upload: ${r.read} lines read, ${r.rows.length} loaded, ${r.read - r.rows.length} left out.`], [], { ...Object.fromEntries(r.noDelivery.map((b) => [b, SKIP])), ...Object.fromEntries(Object.entries(sfUi.benefitAs).filter(([, v]) => v === SKIP)), ...Object.fromEntries(r.benefits.filter((b) => b.chosen !== "").map((b) => [b.benefit, b.chosen])) });
  if (res.ok) state.sfChoices = { ...state.sfChoices, ...Object.fromEntries(r.noDelivery.map((b) => [b, SKIP])), ...sfUi.benefitAs };
  if (res.ok) {
    await reloadLive();
    recompute();
    sfUi.note = `Loaded: ${res.created} new gifts, ${res.unchanged} already saved. Items without a workflow are listed under Needs attention.`;
  } else sfUi.note = res.error || "The upload did not finish. Nothing more was saved; you can try again.";
  sfUi.busy = "";
  draw();
}

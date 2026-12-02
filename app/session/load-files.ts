/**
 * load-files.ts
 *
 * What it does: loading the CSV files chosen on the data page: read each file in the browser, match the items, then send the lines to the server (signed in) or make work orders here (demo). Each step is shown, so the page never looks stuck.
 * Who calls it: app/events/page-clicks.ts (the Load button) and app/main.ts (the error guard).
 * Depends on: app/state.ts, app/session/live.ts, app/draw/draw.ts, app/shared/api.ts and the export adapter in modules/01e.
 */

import { parseCsv, toRecords } from "../../modules/01-data-mapping/csv";
import { adaptFiles } from "../../modules/01e-crm-export-adapter/export-adapter";
import { catalogueFromFiles, type CatalogueItem } from "../../modules/01e-crm-export-adapter/catalogue-list";
import { importFeed, saveCatalogue } from "../shared/api";
import { packFeed } from "../../modules/01e-crm-export-adapter/compact";
import { state } from "../state";
import { refresh, reloadLive } from "./live";
import { draw } from "../draw/draw";

// --- Reading the files ---
// Rule: files chosen here are parsed in the browser. Nothing is sent anywhere or saved.
// Each step is shown with a spinner, and the page is given a moment to paint between steps, so it never looks stuck.
export const paint = () => new Promise<void>((r) => setTimeout(r, 40));
export async function step(text: string): Promise<void> {
  state.loading = text;
  draw();
  await paint();
}
export async function loadFiles(files: File[]): Promise<void> {
  state.loadNote = "";
  try {
    const parsed = [];
    for (const [i, f] of files.entries()) {
      await step(`Reading file ${i + 1} of ${files.length}: ${f.name}`);
      parsed.push(toRecords(parseCsv(await f.text())).records);
    }
    await step("Matching items, plans and feedback flags...");
    const r = adaptFiles(parsed, (state.outbox as { settings?: { keepDonorEmail?: boolean } } | undefined)?.settings?.keepDonorEmail === true); // Rule (DECISIONS 355): an address leaves the file only when the organisation keeps donor email
    if (r.rows.length === 0) {
      // Rule (DECISIONS 450): the Catalogue items file on its own is kept, so items can be set up before any gift. Nothing else is read or changed.
      const only = catalogueFromFiles(parsed);
      state.loadNote = only.length === 0 ? (r.issues[0]?.message ?? "The files could not be read.") : await keepCatalogue(only);
      if (only.length > 0) state.pendingFiles = [];
      return;
    }
    if (state.live()) {
      await step(`Sending ${r.counts.lines} lines to your saved data and auditing them...`);
      const res = await importFeed(packFeed(r.rows), files.map((f) => f.name).join(", "), r.issues.map((i) => i.message), catalogueFromFiles(parsed)); // Rule (DECISIONS 387): the whole catalogue is kept, feedback or not
      if (!res.ok) throw new Error(res.error || "The import did not finish.");
      await reloadLive();
      // The Salesforce card needs the whole catalogue at once, not only after the page is opened again.
      const catalogue = catalogueFromFiles(parsed);
      if (catalogue.length > 0) state.itemCatalogue = catalogue;
      state.pendingFiles = [];
      const a = state.audits[0];
      state.loadNote = `Imported ${res.rows} lines: ${res.created} new work orders, ${res.unchanged} already saved.${r.info?.length ? ` ${r.info.join(" ")}` : ""}${a ? ` Audit: ${a.counts.changed + a.counts.moved} changed or moved, ${a.complete ? a.counts.removed : 0} no longer in the CRM.` : ""} ${state.attention.filter((i) => i.status === "open").length} need attention. Saved.`;
      return;
    }
    await step(`Making work orders from ${r.counts.lines} lines...`);
    state.feedRows = r.rows;
    state.workOrders = [];
    state.review = [];
    refresh();
    state.message = "";
    state.pendingFiles = [];
    state.loadNote = `Loaded ${r.counts.lines} lines from your files, ${r.counts.feedbackLines} need feedback, ${state.workOrders.length} work orders made. NOT SAVED: you are not signed in, so this is lost when you refresh. They stayed in this browser.${r.issues.length ? ` ${r.issues.length} note${r.issues.length === 1 ? "" : "s"}, first: ${r.issues[0]?.message}` : ""}`;
  } catch (e) {
    state.loadNote = `The files could not be loaded: ${e instanceof Error ? e.message : "unknown error"}`;
  } finally {
    state.loading = "";
    draw();
  }
}

// --- The catalogue on its own ---
async function keepCatalogue(catalogue: CatalogueItem[]): Promise<string> {
  const needs = catalogue.filter((c) => c.feedback === true).length;
  if (state.live()) {
    await step(`Keeping ${catalogue.length} catalogue items...`);
    const res = await saveCatalogue(catalogue);
    if (!res.ok) return res.error || "The catalogue could not be kept.";
  }
  state.itemCatalogue = catalogue;
  return `Kept ${catalogue.length} catalogue items, ${needs} of them need feedback. No gifts were loaded. Next: match the items to workflows on the Workflows page.${state.live() ? "" : " NOT SAVED: you are not signed in."}`;
}

// --- The error guard ---
export function installLoadGuard(): void {
  // Rule: if anything fails unexpectedly, say so in the load card instead of leaving the page looking stuck.
  (globalThis as { addEventListener?: (type: "error", h: (e: ErrorEvent) => void) => void }).addEventListener?.("error", (e) => {
    if (!state.loading) return;
    state.loading = "";
    state.loadNote = `Something went wrong: ${e.message}`;
    draw();
  });
}

/**
 * catalogue-reader.ts
 *
 * What it does: reads the CRM's catalogue through its API (docs/CRM-API-BRIEF.md part B, docs/CRM-API-NEXT.md section 1, DECISIONS 481),
 * so the items can be set up before the first gift without uploading the Catalogue items file.
 * Who calls it: the server's connector (api/_server.ts), for the "Read the catalogue" button. Depends on: reader.ts (the errors and the fetch shape). The network call is injected, so tests need no network.
 * Data flow: the base address and the read key -> GET catalogue, page after page -> rows as text -> a list of { id, name, feedback }.
 *
 * Rules:
 * - Rule: an item is known by its code when the CRM gives one, as on the feed (DECISIONS 475), so an item set up here is the same item its first gift arrives for.
 * - Rule: a deleted item is left out of the list to set up. It stays in the CRM, and a past gift for it is still read from the feed.
 * - Rule: only the code, the name and whether it needs feedback are kept. Prices, notes and everything else stay behind.
 * - Rule: a CRM that does not offer the catalogue yet is said in plain words. It is never an error that stops a pick-up.
 */

import { ConnectorError, MAX_PAGES, PAGE_SIZE, type ApiConfig, type FetchLike } from "./reader.js";

export type CatalogueResource = "items" | "causes" | "projects" | "segments" | "bundles" | "price_lines" | "sites";
export type CatalogueRow = Record<string, string>;
export class CatalogueNotOffered extends ConnectorError {}

const clean = (url: string): string => url.replace(/\/+$/, "");
const asText = (rows: unknown[]): CatalogueRow[] => (rows as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, v == null ? "" : String(v)])));

// --- Reading ---

// The two ways the call was written down: ?resource=items (CRM-API-NEXT) and /items (the first brief). Whichever the CRM built is used.
const addresses = (base: string, resource: string): string[] => [`${clean(base)}/catalogue?resource=${resource}&`, `${clean(base)}/catalogue/${resource}?`];

/** Reads one resource of the catalogue to its last page. Throws CatalogueNotOffered when the CRM has no such call yet. */
export async function readCatalogue(config: ApiConfig, fetchImpl: FetchLike, resource: CatalogueResource, since?: string): Promise<CatalogueRow[]> {
  const headers = { Authorization: `Bearer ${config.token}` };
  for (const address of addresses(config.baseUrl, resource)) {
    const all: CatalogueRow[] = [];
    let cursor = "", found = true;
    for (let page = 0; page < MAX_PAGES && found; page++) {
      const query = [`limit=${PAGE_SIZE}`, since ? `since=${encodeURIComponent(since)}` : "", cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter((x) => x !== "").join("&");
      const res = await fetchImpl(`${address}${query}`, { headers }).catch(() => { throw new ConnectorError("Could not reach the CRM. Check the connection and the connector address."); });
      if (res.status === 404 && page === 0) { found = false; break; } // not at this address: try the other way of writing it
      if (res.status === 401 || res.status === 403) throw new ConnectorError("The CRM refused the key for the catalogue. Ask the CRM developer whether the read key may read the catalogue.");
      if (!res.ok) throw new ConnectorError(`The CRM answered with an error (${res.status}). Try again later.`);
      const body = (await res.json()) as { rows?: unknown; next?: unknown };
      if (!Array.isArray(body.rows)) throw new ConnectorError("The CRM answer did not contain a list of rows.");
      all.push(...asText(body.rows));
      const next = typeof body.next === "string" ? body.next : "";
      if (next === "" || next === cursor) return all;
      cursor = next;
    }
    if (found) throw new ConnectorError(`The CRM catalogue did not end after ${MAX_PAGES} pages. Nothing was saved.`);
  }
  throw new CatalogueNotOffered("The CRM does not offer its catalogue yet. Until it does, upload the Catalogue items file on Upload files.");
}

// --- From rows to the list of items (pure) ---

const yes = (v: string | undefined): boolean => ["1", "true", "yes"].includes((v ?? "").trim().toLowerCase());

/** The items to keep: each code once, deleted ones left out. `feedback` is the CRM's own mark (2, or the words Feedback report). */
export function itemsFromCatalogue(rows: CatalogueRow[]): { id: string; name: string; feedback?: true }[] {
  const out = new Map<string, { id: string; name: string; feedback?: true }>();
  for (const r of rows) {
    const id = (r["item_code"] || r["item_id"] || "").trim(), name = (r["item_name"] ?? "").trim();
    if (id === "" || name === "" || yes(r["is_deleted"]) || out.has(id)) continue;
    const needs = ["2", "feedback report"].includes((r["item_feedback"] ?? "").trim().toLowerCase());
    out.set(id, { id, name, ...(needs ? { feedback: true as const } : {}) });
  }
  return [...out.values()];
}

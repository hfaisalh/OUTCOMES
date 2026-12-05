/**
 * reader.ts
 *
 * What it does: the two sides of a CRM connector, written as interfaces so a CRM can be read through
 * a database view or an API without changing anything else (DECISIONS 30). Includes the API
 * versions, a fixed-rows version for tests and demos, and plain-English errors.
 * Who calls it: the pick-up job.
 * Depends on: feed.ts and report-back.ts types. The network call is injected, so tests need no network.
 *
 * A database reader is written by the organisation's developers: run `SELECT * FROM <the feed view>`
 * and return the rows as text (see docs/CRM-FEED-SPEC.md). It needs only read access to that view.
 */

import type { FeedRow } from "./feed.js";
import type { ReportBackItem } from "./report-back.js";

// The read side: the CRM as the data input.
export interface CrmReader {
  // `since` is an ISO timestamp, when given only lines changed after it are wanted. A reader may ignore it.
  readFeed(since?: string): Promise<FeedRow[]>;
}

// The write side: report back to the CRM. Kept separate from reading.
export interface CrmReporter {
  send(items: ReportBackItem[]): Promise<void>;
}

export class ConnectorError extends Error {}

export type FetchLike = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface ApiConfig {
  baseUrl: string; // for example https://crm.example.org/api/outcomes
  token: string; // read-only token for reading, a separate token for reporting. Never logged.
}

const clean = (url: string) => url.replace(/\/+$/, "");

// Plain English for what went wrong, without ever including the token.
function failure(status: number): ConnectorError {
  if (status === 401 || status === 403) return new ConnectorError("The CRM refused the key. Check that the read key is the right one for this address, and that the connection is switched on in the CRM.");
  if (status === 404) return new ConnectorError("The CRM address was not found. Check the connector address.");
  return new ConnectorError(`The CRM answered with an error (${status}). Try again later.`);
}

// Everything is handled as text, whatever the CRM sent.
const asText = (rows: unknown[]): FeedRow[] => (rows as Record<string, unknown>[]).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? "" : String(v)])));

export const PAGE_SIZE = 1000; // the most rows the CRM gives in one page (docs/CRM-API-BRIEF.md)
export const MAX_PAGES = 200; // a guard: a feed that never ends is stopped and reported, not followed for ever

// One page of the feed: its rows and the cursor of the next page ("" on the last one).
async function feedPage(config: ApiConfig, fetchImpl: FetchLike, since: string | undefined, cursor: string, limit: number): Promise<{ rows: FeedRow[]; next: string }> {
  const query = [`limit=${limit}`, since ? `since=${encodeURIComponent(since)}` : "", cursor ? `cursor=${encodeURIComponent(cursor)}` : ""].filter((x) => x !== "").join("&");
  const res = await fetchImpl(`${clean(config.baseUrl)}/feed?${query}`, { headers: { Authorization: `Bearer ${config.token}` } }).catch(() => {
    throw new ConnectorError("Could not reach the CRM. Check the connection and the connector address.");
  });
  if (!res.ok) throw failure(res.status);
  const body = (await res.json()) as { rows?: unknown; next?: unknown };
  if (!Array.isArray(body.rows)) throw new ConnectorError("The CRM answer did not contain a list of rows.");
  return { rows: asText(body.rows), next: typeof body.next === "string" ? body.next : "" };
}

// Reads the feed from an API that answers { rows: [ ... ], next: "" }, page after page until `next` is empty.
// Rule: the same `since` goes with every page. A row may come twice across pages; the feed reader keeps one line per line_id.
export function apiReader(config: ApiConfig, fetchImpl: FetchLike): CrmReader {
  return {
    async readFeed(since) {
      const all: FeedRow[] = [];
      let cursor = "";
      for (let page = 0; page < MAX_PAGES; page++) {
        const got = await feedPage(config, fetchImpl, since, cursor, PAGE_SIZE);
        all.push(...got.rows);
        if (got.next === "" || got.next === cursor) return all;
        cursor = got.next;
      }
      throw new ConnectorError(`The CRM feed did not end after ${MAX_PAGES} pages. Nothing was saved.`);
    },
  };
}

// --- Trying a connection without saving anything ---

export interface ConnectionCheck { name: string; ok: boolean; detail: string }
export interface ConnectionTest { ok: boolean; checks: ConnectionCheck[] }
// The columns OUTCOMES cannot work without.
export const NEEDED_COLUMNS = ["line_id", "transaction_ref", "status", "paid_at", "supporter_id", "supporter_name", "item_id", "item_name", "item_feedback", "is_recurring", "subscription_id", "amount", "quantity"];

/**
 * Tries the connection: asks for the schema and for five rows, and says what it found.
 * Rule: it returns names and counts only. No row, no donor and no value from a row leaves this function.
 */
export async function testConnection(config: ApiConfig, fetchImpl: FetchLike): Promise<ConnectionTest> {
  const checks: ConnectionCheck[] = [];
  const say = (name: string, ok: boolean, detail: string): void => void checks.push({ name, ok, detail });
  const headers = { Authorization: `Bearer ${config.token}` };
  try {
    const res = await fetchImpl(`${clean(config.baseUrl)}/schema`, { headers });
    if (!res.ok) say("The CRM answers and accepts the key", false, failure(res.status).message);
    else {
      const body = (await res.json()) as { version?: unknown; resources?: { fields?: { name?: unknown }[] }[] };
      const names = (body.resources?.[0]?.fields ?? []).map((f) => String(f.name ?? ""));
      say("The CRM answers and accepts the key", true, `API version ${String(body.version ?? "not given")}.`);
      const lost = NEEDED_COLUMNS.filter((c) => !names.includes(c));
      say("The feed has the columns AMAL Platform needs", lost.length === 0, lost.length === 0 ? `${names.length} columns are offered.` : `Missing: ${lost.join(", ")}.`);
    }
  } catch {
    say("The CRM answers and accepts the key", false, "Could not reach the CRM. Check the address.");
    return { ok: false, checks };
  }
  if (checks.some((c) => !c.ok)) return { ok: false, checks };
  try {
    const got = await feedPage(config, fetchImpl, undefined, "", 5);
    const lost = got.rows.length === 0 ? [] : NEEDED_COLUMNS.filter((c) => !(c in got.rows[0]!));
    say("The feed gives rows", lost.length === 0, got.rows.length === 0 ? "It answered with no rows. That is right for an empty CRM." : lost.length === 0 ? `${got.rows.length} rows came, each with ${Object.keys(got.rows[0]!).length} columns.` : `Rows came without: ${lost.join(", ")}.`);
    say("The feed comes in pages", true, got.next !== "" ? "A next page is offered, so the whole feed can be read." : "Everything fitted in one page.");
  } catch (e) {
    say("The feed gives rows", false, e instanceof ConnectorError ? e.message : "The feed could not be read.");
  }
  return { ok: checks.every((c) => c.ok), checks };
}

// Sends report-back items to an API that accepts { items: [ ... ] }.
export function apiReporter(config: ApiConfig, fetchImpl: FetchLike): CrmReporter {
  return {
    async send(items) {
      if (items.length === 0) return;
      const res = await fetchImpl(`${clean(config.baseUrl)}/report-back`, {
        method: "POST",
        headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      }).catch(() => {
        throw new ConnectorError("Could not reach the CRM. Check the connection and the connector address.");
      });
      if (!res.ok) throw failure(res.status);
    },
  };
}

// A reader over rows you already have: tests, demos, and a database reader's result.
export const rowsReader = (rows: FeedRow[]): CrmReader => ({ readFeed: async () => rows });

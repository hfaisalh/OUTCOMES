/**
 * reader-pages.test.ts
 *
 * What it does: shows the API reader following the CRM's pages, and the connection test that saves nothing (DECISIONS 467).
 * The pretend CRM here answers in the shape MWF's CRM really uses: { rows, next, count, server_time }. Invented data only.
 * Who calls it: vitest. Depends on: reader.ts.
 */
import { describe, expect, it } from "vitest";
import { apiReader, ConnectorError, NEEDED_COLUMNS, testConnection, type FetchLike } from "./reader";

// --- A pretend CRM ---
const row = (id: number): Record<string, string> => ({ ...Object.fromEntries(NEEDED_COLUMNS.map((c) => [c, "x"])), line_id: String(id) });
const calls: string[] = [];
function crm(total: number, pageSize = 2, schemaColumns: string[] = NEEDED_COLUMNS, key = "good"): FetchLike {
  return async (url, init) => {
    calls.push(url);
    if (init?.headers?.["Authorization"] !== `Bearer ${key}`) return { ok: false, status: 401, json: async () => ({ error: "A valid bearer token is needed" }) };
    if (url.includes("/schema")) return { ok: true, status: 200, json: async () => ({ version: "1", resources: [{ fields: schemaColumns.map((name) => ({ name })) }] }) };
    const q = new URL(url).searchParams;
    const from = Number(q.get("cursor") ?? "0");
    const size = Math.min(Number(q.get("limit") ?? "1000"), pageSize);
    const rows = Array.from({ length: Math.max(0, Math.min(size, total - from)) }, (_, i) => row(from + i + 1));
    return { ok: true, status: 200, json: async () => ({ rows, next: from + size < total ? String(from + size) : "", count: rows.length, server_time: "2026-12-03T19:00:00Z" }) };
  };
}
const config = { baseUrl: "https://crm.example.org/api/outcomes/v1/", token: "good" };

// --- Examples ---
describe("reading a feed that comes in pages", () => {
  it("follows next until it is empty, and sends the same since with every page", async () => {
    calls.length = 0;
    const rows = await apiReader(config, crm(5)).readFeed("2026-12-01T00:00:00Z");
    expect(rows.map((r) => r["line_id"])).toEqual(["1", "2", "3", "4", "5"]);
    expect(calls).toHaveLength(3);
    expect(calls.every((u) => u.includes("since=2026-12-01T00%3A00%3A00Z"))).toBe(true);
    expect(calls[1]).toContain("cursor=2");
  });
  it("gives no rows for an empty CRM", async () => {
    expect(await apiReader(config, crm(0)).readFeed()).toEqual([]);
  });
  it("says in plain words when the key is refused", async () => {
    await expect(apiReader({ ...config, token: "wrong" }, crm(5)).readFeed()).rejects.toThrow(ConnectorError);
  });
});

describe("trying a connection", () => {
  it("passes when the key is accepted and the feed has what AMAL Platform needs", async () => {
    const t = await testConnection(config, crm(9));
    expect(t.ok).toBe(true);
    expect(t.checks.map((c) => c.ok)).toEqual([true, true, true, true]);
  });
  it("never returns a value from a row, only names and counts", async () => {
    const t = await testConnection(config, async (url, init) => (await crm(3)(url, init)).ok ? { ok: true, status: 200, json: async () => (url.includes("/schema") ? { version: "1", resources: [{ fields: NEEDED_COLUMNS.map((name) => ({ name })) }] } : { rows: [{ ...row(1), supporter_name: "Sample Person" }], next: "" }) } : { ok: false, status: 401, json: async () => ({}) });
    expect(JSON.stringify(t)).not.toContain("Sample Person");
  });
  it("fails, naming the columns, when the feed lacks one AMAL Platform needs", async () => {
    const t = await testConnection(config, crm(3, 2, NEEDED_COLUMNS.filter((c) => c !== "item_feedback")));
    expect(t.ok).toBe(false);
    expect(t.checks[1]!.detail).toContain("item_feedback");
  });
  it("fails with what to check when the key is refused", async () => {
    const t = await testConnection({ ...config, token: "wrong" }, crm(3));
    expect([t.ok, t.checks[0]!.detail]).toEqual([false, "The CRM refused the key. Check that the read key is the right one for this address, and that the connection is switched on in the CRM."]);
  });
});

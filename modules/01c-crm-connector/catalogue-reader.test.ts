/**
 * catalogue-reader.test.ts
 *
 * What it does: checks reading the CRM's catalogue through its API: pages are followed, both ways of writing the address are tried,
 * a CRM without the call is said plainly, and rows become the short list of items. Invented data only.
 * Who calls it: npm test. Depends on: catalogue-reader.ts.
 */

import { describe, expect, it } from "vitest";
import { CatalogueNotOffered, itemsFromCatalogue, readCatalogue } from "./catalogue-reader.js";
import type { FetchLike } from "./reader.js";

const cfg = { baseUrl: "https://crm.example.org/api/outcomes/v1/", token: "invented-read-key-0001" };
const answer = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("reading the catalogue from the CRM", () => {
  it("follows the pages to the last one, with the key in the header and never in the address", async () => {
    const asked: string[] = [];
    const f: FetchLike = async (url, init) => {
      asked.push(url);
      expect(init?.headers?.["Authorization"]).toBe("Bearer invented-read-key-0001");
      return url.includes("cursor=p2") ? answer(200, { rows: [{ item_id: 2, item_code: "SAMPLE-002", item_name: "Sample Item B" }], next: "" }) : answer(200, { rows: [{ item_id: 1, item_code: "SAMPLE-001", item_name: "Sample Item A" }], next: "p2" });
    };
    const rows = await readCatalogue(cfg, f, "items");
    expect(rows.map((r) => r["item_code"])).toEqual(["SAMPLE-001", "SAMPLE-002"]);
    expect(rows[0]?.["item_id"]).toBe("1"); // everything is text
    expect(asked[0]).toBe("https://crm.example.org/api/outcomes/v1/catalogue?resource=items&limit=1000");
    expect(asked.join(" ")).not.toContain("invented-read-key");
  });
  it("tries the other way of writing the address when the first is not found", async () => {
    const f: FetchLike = async (url) => (url.includes("/catalogue/items?") ? answer(200, { rows: [{ item_code: "SAMPLE-001", item_name: "Sample Item A" }], next: "" }) : answer(404));
    expect(await readCatalogue(cfg, f, "items")).toHaveLength(1);
  });
  it("says plainly when the CRM does not offer the catalogue yet", async () => {
    await expect(readCatalogue(cfg, async () => answer(404), "items")).rejects.toBeInstanceOf(CatalogueNotOffered);
    await expect(readCatalogue(cfg, async () => answer(404), "items")).rejects.toThrow("does not offer its catalogue yet");
  });
  it("says so when the key is refused, without the key in the words", async () => {
    await expect(readCatalogue(cfg, async () => answer(403), "items")).rejects.toThrow("refused the key");
    await expect(readCatalogue(cfg, async () => answer(403), "items")).rejects.not.toThrow("invented-read-key");
  });
});

describe("the items kept from the catalogue", () => {
  it("knows an item by its code, keeps the feedback mark, and leaves out deleted and repeated ones", () => {
    const items = itemsFromCatalogue([
      { item_id: "1", item_code: "SAMPLE-001", item_name: "Sample Pump", item_feedback: "2", is_deleted: "0" },
      { item_id: "2", item_code: "", item_name: "Sample Fund", item_feedback: "1" },
      { item_id: "3", item_code: "SAMPLE-003", item_name: "Sample Old Item", item_feedback: "2", is_deleted: "1" },
      { item_id: "9", item_code: "SAMPLE-001", item_name: "Sample Pump again" },
      { item_id: "4", item_code: "SAMPLE-004", item_name: "" },
    ]);
    expect(items).toEqual([{ id: "SAMPLE-001", name: "Sample Pump", feedback: true }, { id: "2", name: "Sample Fund" }]);
  });
});

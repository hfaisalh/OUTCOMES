/**
 * catalogue-list.test.ts
 *
 * What it does: shows that the whole catalogue is listed, feedback or not (DECISIONS 387), with invented items.
 * Who calls it: vitest.
 */
import { describe, expect, it } from "vitest";
import { catalogueFromFiles, cleanCatalogue } from "./catalogue-list";

describe("the CRM catalogue", () => {
  it("lists every item once, with or without a feedback trigger", () => {
    const catalogue = [{ "Item SKU": "A", Item: "Medium Pump", "Feedback type": "Acknowledgement only" }, { "Item SKU": "B", Item: "Small Pump", "Feedback type": "Feedback report" }, { "Item SKU": "A", Item: "Again", "Feedback type": "" }];
    expect(catalogueFromFiles([[{ "Line ID": "1" }], catalogue])).toEqual([{ id: "A", name: "Medium Pump" }, { id: "B", name: "Small Pump" }]);
  });
  it("drops anything that is not an item", () => {
    expect(cleanCatalogue("nonsense")).toEqual([]);
    expect(cleanCatalogue([{ id: "", name: "x" }, { id: "1" }, null])).toEqual([]);
  });
});

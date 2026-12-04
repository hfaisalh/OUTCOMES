/** gift-place.test.ts: where a gift is worked on now (decision 512), with the invented sample setup and scenario. */
import { describe, expect, it } from "vitest";
import { type GiftRow } from "../../modules/04b-commitments/gifts";
import { giftPlace, placeAttrs, placeButton } from "./gift-place";
import type { View } from "../shared/pages";

// A gift and where it stands, as the list gives them: only what the rule reads.
const gift = (over: Partial<GiftRow> = {}): GiftRow => ({ key: "S1", kind: "recurring", frameworkId: "fw", unrouted: false, planStatus: "active", paid: 1, planned: null, payments: [] as never, ...over }) as GiftRow;
const fws = [{ id: "fw", instalment: "each_payment" }] as unknown as View["frameworks"];
const view = (over: Partial<View> = {}): View => ({ workOrders: [], frameworks: fws, projects: [], today: "2026-12-04", ...over }) as View;
const waiting = (partner = "") => ({ state: "waiting" as const, who: "", partner });

describe("where a gift is worked on now", () => {
  it("sends a released gift with no partner to Assignment", () => {
    expect(giftPlace(view(), gift(), waiting())).toEqual({ page: "assignment", label: "Go to Assignment, to give it a partner" });
  });
  it("has no place for a gift with no workflow, a parked plan or an excluded payment: its details are the place", () => {
    expect(giftPlace(view(), gift({ frameworkId: "", unrouted: true }), waiting())).toBeNull();
    expect(giftPlace(view(), gift({ planStatus: "paused" }), waiting())).toBeNull();
    expect(giftPlace(view(), gift({ kind: "excluded" }), { state: "n/a", who: "", partner: "" })).toBeNull();
  });
  it("sends a gift assigned to a partner, with no live assignment waiting for an answer, to Allocate", () => {
    expect(giftPlace(view(), gift(), waiting("Sample Trust"))?.page).toBe("allocate");
  });
  it("writes the place on a button, with the batch, the gift and the tab it names", () => {
    expect(placeAttrs({ page: "confirmation", label: "x", batch: "trust|2" })).toBe('data-goto="confirmation" data-goto-batch="trust|2"');
    expect(placeAttrs({ page: "progress", label: "x", progress: "sub:S1", tab: "report" })).toBe('data-goto="progress" data-goto-prg="sub:S1" data-goto-tab="report"');
    expect(placeButton({ page: "allocate", label: "Go to Allocate" })).toContain('data-goto="allocate">Go to Allocate</button>');
    expect(placeButton(null)).toBe("");
  });
});

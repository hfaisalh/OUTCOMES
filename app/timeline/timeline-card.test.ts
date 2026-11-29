/**
 * timeline-card.test.ts
 *
 * What it does: tests the History card (DECISIONS 353): events newest first with their day, who, stage and status in words, the filter with a count on each button and the one that is on, the lines about what cannot be shown, the empty state, and who is shown what. Invented data only.
 * Who calls it: vitest. Depends on: timeline-card.ts, timeline-state.ts and the timeline fixture.
 */
import { describe, expect, it } from "vitest";
import { state as world } from "../../modules/24-timeline/fixture";
import type { View } from "../shared/pages";
import { timelineCard } from "./timeline-card";
import { timelineState } from "./timeline-state";
import { newTimelineUi } from "./timeline-ui";

const w = world();
const view = (over: Partial<View> = {}): View => ({
  workOrders: w.workOrders.map((x) => ({ ...x, itemId: x.itemName === "Small Pump" ? "WAT" : "ORP" })) as never, review: [], frameworks: [{ id: "f", stages: [{ id: "basic-details", label: "Basic details", days: 5 }] }] as never,
  assignments: { records: w.assignments }, confirmations: { records: w.confirmations }, progress: { records: w.progress }, allocations: { records: w.allocations, counter: 3 }, enrolments: { records: w.enrolments, counter: 2 },
  beneficiaries: { records: w.beneficiaries as never, counters: {} }, projects: [{ id: "P-1", name: "Sample Care Partners" }] as never, giftProjects: [{ id: "GP-1", name: "Aghosh Orphan Home" }] as never,
  outbox: { records: w.outbox, settings: { baseUrl: "", givingUrl: "", organisation: "" } } as never, timelineUi: newTimelineUi(), ...over,
} as View);

describe("the History card", () => {
  it("lists what happened, with the day, who, the stage and a status in words", () => {
    const html = timelineCard(view(), "gift", "sub:601");
    expect(html).toContain("<h3>History</h3>");
    expect(html).toContain("Sample Care Partners rejected the gift: No room this month");
    expect(html).toContain("Rejected</span>");
    expect(html).toContain("Pat Partner");
    expect(html).toContain("Confirmation");
    expect(html).toContain('data-tl-ensure="gift:sub:601"');
    expect(html.indexOf("Feedback from the donor recorded")).toBeLessThan(html.indexOf("Gift received from"));
  });
  it("has a filter with a count on each button and says which one is on", () => {
    const all = timelineCard(view(), "gift", "sub:601");
    expect(all).toContain('data-tl-stage="" aria-pressed="true">All (');
    const ui = newTimelineUi(); ui.stage = "review";
    const one = timelineCard(view({ timelineUi: ui }), "gift", "sub:601");
    expect(one).toContain('data-tl-stage="review" aria-pressed="true"');
    expect(one).toContain("Reviewed and approved");
    expect(one).not.toContain("Phase done: Basic details");
  });
  it("opens what an event is about", () => {
    expect(timelineCard(view(), "gift", "sub:601")).toContain('data-tl-open="beneficiary:B-0001"');
    expect(timelineCard(view(), "beneficiary", "B-0001")).toContain('data-tl-open="partner:P-1"');
    expect(timelineCard(view(), "outcome", "PMP-0007")).toContain("Allocated to outcome PMP-0007");
  });
  it("says plainly that there is no log in the demo, and that it is reading it when signed in", () => {
    expect(timelineCard(view({ live: false }), "gift", "sub:601")).toContain("change log is not kept here");
    expect(timelineCard(view({ live: true }), "gift", "sub:601")).toContain("Reading who took each step");
  });
  it("says so when nothing has happened, and shows no filter", () => {
    const html = timelineCard(view(), "gift", "none");
    expect(html).toContain("Nothing has happened to this gift yet.");
    expect(html).not.toContain("hist-filter");
  });
  it("never shows a beneficiary or outcome history the sponsor's name, a link or a message's words", () => {
    for (const html of [timelineCard(view(), "beneficiary", "B-0001"), timelineCard(view(), "outcome", "PMP-0007")]) {
      expect(html).not.toContain("Sample Supporter");
      expect(html).not.toContain("token0001");
      expect(html).not.toContain("Your update from");
    }
  });
});

describe("the state the timeline is built from", () => {
  it("takes the names of benefits and the words of each phase from the screen", () => {
    const s = timelineState(view());
    expect(s.stepLabels?.["basic-details"]).toBe("Basic details");
    expect(s.itemNames?.["WAT"]).toBe("Small Pump");
    expect(s.partners[0]?.name).toBe("Sample Care Partners");
    expect(s.changes).toBeUndefined();
  });
});

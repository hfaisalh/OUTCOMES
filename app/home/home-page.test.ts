/**
 * home-page.test.ts
 *
 * What it does: tests the Home page and the setup guide (DECISIONS 328, 451): the three doors, the one that is built, and the wizard's steps, their done marks and Back and Next. Invented data. These tests double as examples.
 * Who calls it: vitest. Depends on: home-page.ts, setup-guide.ts and setup-steps.ts.
 */
import { describe, expect, it } from "vitest";
import { homePage, noHomeUi } from "./home-page";
import { healthSteps } from "./health-guide";
import { guideSteps } from "./setup-steps";
import { todaySteps } from "./today-guide";
import type { View } from "../shared/pages";

const empty = (over: Partial<View> = {}): View => ({ workOrders: [], frameworks: [], giftProjects: [], projects: [], beneficiaries: { records: [], counters: {} }, assignments: { records: [] }, allocations: { records: [], counter: 0 }, review: [], today: "2026-11-29", features: { users: false }, ...over }) as unknown as View; // the Users page is switched off here, so the counts below are of the steps every organisation has
const full = (): View => empty({ workOrders: [{ key: "a", categoryId: "c", paidDate: "2026-07-01", subscriptionId: "", status: "ready" } as never], frameworks: [{ id: "wf", name: "W", assign: "auto", unit: "u", cycle: "on_delivery", reportType: "", unitsPerBeneficiary: 1 } as never], itemKinds: { I1: "person" }, itemFramework: { I1: "wf" }, flaggedItems: [{ id: "I1", name: "Sample Sponsorship", count: 0 }], proposals: { funders: [{ id: "F1" }], records: [], counter: 0, funderCounter: 1 } as never, projects: [{ id: "p" } as never], giftProjects: [{ id: "g", name: "G", partnerIds: ["p"] } as never], beneficiaries: { records: [{ id: "b" } as never], counters: {} }, assignments: { records: [{ key: "a" } as never] }, allocations: { records: [{ key: "a", kind: "outcome" } as never], counter: 1 } });

describe("the Home page", () => {
  it("shows three doors, all of them real buttons now", () => {
    const html = homePage(empty(), noHomeUi());
    expect(html).toContain("<h1>Home</h1>");
    for (const id of ["setup", "today", "health"]) expect(html).toContain(`data-door="${id}"`);
    expect(html).not.toContain("Coming next");
    expect(html).toContain("Start here");
    expect(html).toContain("0 of 10 steps done");
    expect(html).toContain("Nothing needs you right now");
  });
  it("hides the two doors that read the Dashboard from a person who may not see the Dashboard", () => {
    const html = homePage(empty({ canDashboard: false }), noHomeUi());
    expect(html).toContain('data-door="setup"');
    expect(html).not.toContain('data-door="today"');
    expect(html).not.toContain('data-door="health"');
  });
  it("opens the setup guide only when its door is open", () => {
    expect(homePage(empty(), noHomeUi())).not.toContain('id="home-setup"');
    expect(homePage(empty(), { door: "setup", step: "" })).toContain('id="home-setup"');
  });
});

describe("the setup guide", () => {
  it("has ten steps as a new organisation starts, setup first and gifts last, each with why, what to do and where", () => {
    const steps = guideSteps(empty());
    expect(steps.map((s) => s.id)).toEqual(["items", "workflows", "benefits", "partners", "projects", "beneficiaries", "funders", "rules", "gifts", "try"]);
    for (const s of steps) { expect(s.why.length).toBeGreaterThan(40); expect(s.todo.length).toBeGreaterThanOrEqual(3); expect(s.page).not.toBe(""); expect(s.phase).toBeTruthy(); }
  });
  it("ticks a step when the work is really there, and says what is found in words", () => {
    expect(guideSteps(empty()).every((s) => !s.done)).toBe(true);
    const all = guideSteps(full());
    expect(all.every((s) => s.done)).toBe(true);
    expect(all.find((s) => s.id === "partners")?.found).toBe("1 partner.");
  });
  it("can be finished up to the gifts with no gift at all (DECISIONS 451)", () => {
    const noGifts = guideSteps({ ...full(), workOrders: [], assignments: { records: [] }, allocations: { records: [], counter: 0 } } as never);
    expect(noGifts.filter((s) => !s.done).map((s) => s.id)).toEqual(["gifts", "try"]);
    expect(noGifts.find((s) => s.id === "items")?.found).toBe("1 item needs feedback.");
  });
  it("starts at the first step not done, shows the one asked for, and moves with Back and Next", () => {
    const start = homePage(empty({ flaggedItems: [{ id: "I1", name: "Sample Sponsorship", count: 0 }] }), { door: "setup", step: "" });
    expect(start).toContain("step 2 of 10"); // the items are in, so the guide opens on workflows
    const third = homePage(empty(), { door: "setup", step: "benefits" });
    expect(third).toContain("What you deliver, step 3 of 10");
    expect(third).toContain('data-guide="workflows"'); // Back
    expect(third).toContain('data-guide="partners"'); // Next
    expect(third).toContain('data-page="benefits"');
    expect(homePage(empty(), { door: "setup", step: "items" })).toMatch(/data-guide="items" disabled>Back/);
  });
  it("explains itself to a new person: how it works, the parts, what to have ready and the words (DECISIONS 451)", () => {
    const html = homePage(empty(), { door: "setup", step: "partners" });
    expect(html).toContain("New to Amal Platform?");
    expect(html).toContain('aria-label="How Amal Platform works"');
    for (const part of ["What you deliver", "Who delivers and who receives", "Go live"]) expect(html).toContain(`<li class="sg-phase" aria-hidden="true">${part}</li>`);
    expect(html.match(/class="sg-phase"/g)?.length).toBe(3); // each part named once
    expect(html).toContain("<b>Have ready:</b>");
    expect(html).toContain("<dt>Super partner</dt>");
    expect(homePage(empty(), { door: "today", step: "" })).not.toContain("New to Amal Platform?"); // only the Set up guide
  });
  it("tells a finished setup so, with a done mark and a word for each step (never colour alone)", () => {
    const html = homePage(full(), { door: "setup", step: "gifts" });
    expect(html).toContain("Everything is set up.");
    expect(html).toContain('<span class="sr-only">Done</span>');
    expect(html).toContain("10 of 10 steps done");
  });
  it("tells staff how many messages wait to be sent, with a button to the Communications tab, and says nothing otherwise (DECISIONS 353)", () => {
    const queued = (id: string, status: string, sendDate: string) => ({ id, status, sendDate });
    const box = (records: unknown[]) => ({ outbox: { records, settings: { baseUrl: "", givingUrl: "", organisation: "" } } as never, today: "2026-11-29" });
    const html = homePage(empty(box([queued("a", "queued", "2026-11-29"), queued("b", "queued", "2026-11-20"), queued("c", "sent", "2026-11-01")])), noHomeUi());
    expect(html).toContain("2 messages are waiting to be sent to donors.");
    expect(html).toContain('data-page="communications"');
    expect(homePage(empty(box([queued("a", "queued", "2026-11-29")])), noHomeUi())).toContain("1 message is waiting");
    expect(homePage(empty(box([queued("c", "sent", "2026-11-01")])), noHomeUi())).not.toContain("waiting to be sent");
    expect(homePage(empty({ ...box([queued("a", "queued", "2026-11-29")]), features: { outbox: false } }), noHomeUi())).not.toContain("waiting to be sent");
    expect(homePage(empty(), noHomeUi())).not.toContain("waiting to be sent");
  });
});

describe("the steps behind a feature switch (DECISIONS 359, 451)", () => {
  it("starts a new organisation with its team step, since the Users page is on unless switched off (DECISIONS 456)", () => {
    expect(guideSteps(empty({ features: {} }))[0]).toMatchObject({ id: "team", title: "Make your roles and invite your team" });
  });
  it("puts the team first, funders after beneficiaries, the reports before going live and telling donors last, only where those features are on", () => {
    const ids = (f: Record<string, boolean>) => guideSteps(empty({ features: f })).map((x) => x.id);
    expect(ids({ users: true, templates: true, outbox: true, proposals: true })).toEqual(["team", "items", "workflows", "benefits", "partners", "projects", "beneficiaries", "funders", "templates", "senders", "rules", "gifts", "try", "tell"]);
    expect(ids({ templates: true, proposals: false, users: false })).toEqual(["items", "workflows", "benefits", "partners", "projects", "beneficiaries", "templates", "rules", "gifts", "try"]);
  });
  it("ticks the funders step when a funder is there", () => {
    const f = (funders: unknown[]) => guideSteps(empty({ features: { proposals: true }, proposals: { funders, records: [], counter: 0, funderCounter: 0 } as never })).find((x) => x.id === "funders");
    expect([f([])?.done, f([{ id: "F1" }])?.done, f([{ id: "F1" }])?.found]).toEqual([false, true, "1 funder."]);
  });
  it("ticks them when the work is there", () => {
    const on = { users: true, templates: true, outbox: true };
    const none = guideSteps(empty({ features: on }));
    expect(none.filter((x) => ["team", "templates", "senders", "tell"].includes(x.id)).every((x) => !x.done)).toBe(true);
    const some = guideSteps(empty({ features: on, logins: [{ email: "a", name: "A", role: "r" }, { email: "b", name: "B", role: "r" }], templates: { records: [{ id: "t" }] } as never, outbox: { records: [{ id: "m", status: "sent", sendDate: "2026-11-01" }], settings: {}, senders: [{ id: "s" }], rules: [{ id: "r" }] } as never }));
    expect(some.filter((x) => ["team", "templates", "senders", "tell"].includes(x.id)).every((x) => x.done)).toBe(true);
  });
});

describe("the Work today door (DECISIONS 359)", () => {
  it("says nothing needs a person when everything is clear, and ticks every step", () => {
    const html = homePage(empty(), { door: "today", step: "" });
    expect(html).toContain('id="home-today"');
    expect(html).toContain("Nothing needs you right now. Check the Dashboard");
    expect(todaySteps(empty()).every((x) => x.done)).toBe(true);
  });
  it("counts what needs a person, puts a count in the rail and opens on the first step with work", () => {
    const v = empty({ outbox: { records: [{ id: "a", status: "queued", sendDate: "2026-11-29" }, { id: "b", status: "queued", sendDate: "2026-11-01" }], settings: {} } as never, features: { outbox: true }, releases: [{ key: "k", days: 20 }] });
    const steps = todaySteps(v);
    expect(steps.find((x) => x.id === "t-tell")).toMatchObject({ done: false, badge: "2", page: "communications" });
    expect(steps.find((x) => x.id === "t-release")).toMatchObject({ done: false, badge: "1", page: "allocate" });
    const html = homePage(v, { door: "today", step: "" });
    expect(html).toContain("2 things need you");
    expect(html).toContain('<span class="sg-badge">2</span>');
    expect(html).toContain("Step 7 of 9"); // the release step is the first with work
  });
  it("leaves out the messages step where the outbox is off", () => {
    expect(todaySteps(empty()).map((x) => x.id)).not.toContain("t-tell");
  });
});

describe("the See how it is going door (DECISIONS 359)", () => {
  it("explains five questions, never shows a figure that has nothing to measure as zero, and links to the Dashboard", () => {
    const steps = healthSteps(empty());
    expect(steps.map((x) => x.id)).toEqual(["h-score", "h-late", "h-quality", "h-people", "h-time"]);
    expect(steps[0]?.found).toContain("Nothing to measure yet");
    expect(steps[0]?.done).toBe(false); // no score yet is not "fine"
    expect(steps[2]?.found).toBe("No work has been reviewed yet.");
    expect(steps.every((x) => x.why.length > 40 && x.todo.length >= 3)).toBe(true);
    const html = homePage(empty(), { door: "health", step: "" });
    expect(html).toContain('id="home-health"');
    expect(html).toContain('data-page="dashboard"');
  });
  it("starts again at the first step when the door changes, so a step id from another guide is ignored", () => {
    expect(homePage(empty(), { door: "health", step: "benefits" })).toContain("Step 1 of 5");
  });
});

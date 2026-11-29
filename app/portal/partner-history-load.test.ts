/**
 * partner-history-load.test.ts
 *
 * What it does: tests how a partner's History is read (DECISIONS 354): it is asked for once, when its tab is first shown; a card inside a hidden tab is not asked for; a failed read is asked for again the next time; and what was read is forgotten after the partner changes anything.
 * Who calls it: vitest. Depends on: partner-history-load.ts, the screen state and a stand-in for the browser's fetch and page.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ensurePartnerHistory as Ensure, ensureVisibleHistories as Visible, forgetPartnerHistory as Forget } from "./partner-history-load";
import type { partnerUi as Ui } from "./partner-state";

let ensure: typeof Ensure, visible: typeof Visible, forget: typeof Forget, ui: typeof Ui;
beforeAll(async () => {
  vi.stubGlobal("document", { addEventListener: () => undefined, querySelectorAll: () => [], getElementById: () => null });
  ui = (await import("./partner-state")).partnerUi;
  ({ ensurePartnerHistory: ensure, ensureVisibleHistories: visible, forgetPartnerHistory: forget } = await import("./partner-history-load"));
});

let asked: string[];
const events = [{ id: "e1", at: "2026-11-02T00:00:00.000Z", who: "the organisation", stage: "assignment", text: "Assigned", status: "", tone: "info", source: "record" }];
const answer = (ok = true) => vi.fn(async (url: string) => { asked.push(decodeURIComponent(url)); return (ok ? { ok: true, json: async () => ({ history: { events } }) } : { ok: false, status: 500, json: async () => ({}) }) as Response; });
const tick = () => new Promise((r) => setTimeout(r, 5));
beforeEach(() => { asked = []; ui.history = {}; });
afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal("document", { addEventListener: () => undefined, querySelectorAll: () => [], getElementById: () => null }); });

describe("reading a partner's History", () => {
  it("asks once for the same thing and keeps what comes back", async () => {
    vi.stubGlobal("fetch", answer());
    ensure("gift:sub:1"); ensure("gift:sub:1");
    await tick();
    expect(asked).toEqual(["/api/outcomes?history=gift:sub:1"]);
    expect(ui.history?.["gift:sub:1"]).toMatchObject({ state: "ready", events });
  });
  it("asks again after a failure, the next time its tab is shown", async () => {
    vi.stubGlobal("fetch", answer(false));
    ensure("beneficiary:PRS-1");
    await tick();
    expect(ui.history?.["beneficiary:PRS-1"]?.state).toBe("error");
    vi.stubGlobal("fetch", answer());
    ensure("beneficiary:PRS-1");
    await tick();
    expect(asked).toHaveLength(2);
    expect(ui.history?.["beneficiary:PRS-1"]?.state).toBe("ready");
  });
  it("does not ask for a card inside a tab that is not open, and does for one that is", async () => {
    vi.stubGlobal("fetch", answer());
    const card = (hidden: boolean, at: string) => ({ dataset: { ptHistory: at }, closest: () => (hidden ? {} : null) });
    visible({ querySelectorAll: () => [card(true, "gift:hidden"), card(false, "gift:shown")] } as unknown as ParentNode);
    await tick();
    expect(asked).toEqual(["/api/outcomes?history=gift:shown"]);
  });
  it("forgets what was read after the partner changes anything", async () => {
    vi.stubGlobal("fetch", answer());
    ensure("gift:sub:1");
    await tick();
    forget();
    expect(ui.history).toEqual({});
    ensure("gift:sub:1");
    await tick();
    expect(asked).toHaveLength(2);
  });
  it("ignores a thing with no kind", () => {
    vi.stubGlobal("fetch", answer());
    ensure("nonsense");
    expect(asked).toEqual([]);
  });
});

/**
 * timeline-load.test.ts
 *
 * What it does: tests asking the server for a history (DECISIONS 353): nothing is asked in the demo, a thing is asked for once, the keys asked for are only that thing's, the answer is kept, and a change makes the next history ask again. Invented data only.
 * Who calls it: vitest. Depends on: timeline-load.ts, the shared state and a stand-in for the browser's fetch.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { state as State } from "../state";
import type { ensureHistory as Ensure, ensureVisible as Visible, forgetHistory as Forget } from "./timeline-load";
import { newTimelineUi } from "./timeline-ui";

// The loader reaches the page's code, which listens on the document when it loads: a stand-in document is given first.
let state: typeof State, ensureHistory: typeof Ensure, forgetHistory: typeof Forget, ensureVisible: typeof Visible;
beforeAll(async () => {
  vi.stubGlobal("document", { addEventListener: () => undefined, getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, body: { appendChild: () => undefined } });
  state = (await import("../state")).state;
  ({ ensureHistory, forgetHistory, ensureVisible } = await import("./timeline-load"));
});

let asked: string[];
const answer = (changes: unknown[]) => vi.fn(async (url: string) => { asked.push(url); return { ok: true, json: async () => ({ changes }) } as Response; });

beforeEach(() => { asked = []; state.timelineUi = newTimelineUi(); state.assignments = { records: [{ key: "sub:601", partnerId: "P-1", giftProjectId: "", itemId: "ORP", parts: 1, how: "auto", at: "2026-07-02T00:00:00.000Z" }] } as never; state.live = () => true; });
afterEach(() => { vi.unstubAllGlobals(); });

describe("asking for a history", () => {
  it("asks for the keys of the thing and keeps what comes back", async () => {
    vi.stubGlobal("fetch", answer([{ at: "2026-09-01T00:00:00.000Z", by: "Sam", action: "x", section: "assignments", key: "sub:601", change: "added", fields: {} }]));
    ensureHistory("gift", "sub:601");
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toHaveLength(1);
    expect(decodeURIComponent(asked[0] as string)).toContain('["sub:601"]');
    expect(state.timelineUi.changes["gift:sub:601"]).toHaveLength(1);
  });
  it("asks once for the same thing, until something changes", async () => {
    vi.stubGlobal("fetch", answer([]));
    ensureHistory("gift", "sub:601"); ensureHistory("gift", "sub:601");
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toHaveLength(1);
    forgetHistory();
    expect(state.timelineUi.changes).toEqual({});
    ensureHistory("gift", "sub:601");
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toHaveLength(2);
  });
  it("asks nothing in the demo, or when there is no id", () => {
    vi.stubGlobal("fetch", answer([]));
    state.live = () => false;
    ensureHistory("gift", "sub:601");
    state.live = () => true;
    ensureHistory("gift", "");
    expect(asked).toEqual([]);
  });
  it("keeps the history from the records when the server cannot be reached, and does not ask again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { asked.push("x"); throw new Error("down"); }));
    ensureHistory("gift", "sub:601"); ensureHistory("gift", "sub:601");
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toHaveLength(1);
    expect(state.timelineUi.changes["gift:sub:601"]).toBeUndefined();
  });
});

describe("a History on a tab (DECISIONS 354)", () => {
  // A stand-in for a window: a History card that is inside a panel which is hidden or shown.
  const root = (hidden: boolean) => ({ querySelector: () => ({ dataset: { tlEnsure: "gift:sub:601" }, closest: () => (hidden ? {} : null) }) }) as unknown as ParentNode;
  it("is not asked for while its tab is not open", async () => {
    vi.stubGlobal("fetch", answer([]));
    ensureVisible(root(true));
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toEqual([]);
  });
  it("is asked for once, when its tab is shown", async () => {
    vi.stubGlobal("fetch", answer([]));
    ensureVisible(root(false)); ensureVisible(root(false));
    await new Promise((r) => setTimeout(r, 5));
    expect(asked).toHaveLength(1);
  });
});


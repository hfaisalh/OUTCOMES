/**
 * beneficiary-data-events.test.ts
 *
 * What it does: tests the Download and Erase buttons of the beneficiary window: both answer a click, erasing needs the ID typed and then a confirmed warning, and a refusal is said beside the button. Invented beneficiary only.
 * Who calls it: vitest. Depends on: beneficiary-data-events.ts, with the page, the server call and the confirm question stood in for.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (e: unknown) => void;
const handlers: Handler[] = [];
const note = { textContent: "" };
const box = { value: "", focus: vi.fn() };
const why = { value: "", focus: vi.fn() }; // the legal reason for erasing
const sent: Record<string, unknown>[] = [];
let sure = true, asked = "", refusal = "";
const made: { download?: string; clicked?: boolean }[] = [];

vi.mock("../shared/ask", () => ({ askSure: async (q: string) => { asked = q; return sure; } }));
vi.mock("../outcomes/outcome-change", () => ({ outcomeChange: async (b: Record<string, unknown>) => { sent.push(b); }, lastError: () => refusal }));
vi.mock("./beneficiary-window", () => ({ renderBenWindow: vi.fn() }));
vi.mock("../../modules/07-beneficiaries/erasure", () => ({ exportBeneficiary: (_r: unknown, _e: unknown, _a: unknown, id: string) => ({ id }) }));
vi.mock("../state", () => ({ state: { benWin: { open: true, id: "PRS-0001", kind: "person" }, beneficiaries: { records: [{ id: "PRS-0001", name: "Sample Child" }] }, enrolments: [], allocations: [], message: "" } }));

const click = (bn: string) => handlers.forEach((h) => h({ target: { closest: () => ({ dataset: { bn } }) } }));
const flush = () => new Promise((r) => setTimeout(r, 10));

beforeAll(async () => {
  vi.stubGlobal("document", {
    getElementById: (id: string) => (id === "rg-erase-note" ? note : id === "rg-erase-confirm" ? box : id === "rg-erase-reason" ? why : null),
    createElement: () => { const a = { href: "", download: "", click() { made.push({ download: a.download, clicked: true }); }, remove() {} }; return a; },
    body: { appendChild() {} },
    addEventListener: (_t: string, h: Handler) => handlers.push(h),
  });
  await import("./beneficiary-data-events");
});
beforeEach(async () => { (await import("../state")).state.benWin = { open: true, id: "PRS-0001", kind: "person" } as never; sent.length = 0; made.length = 0; note.textContent = ""; box.value = ""; why.value = "Court order (invented)"; sure = true; asked = ""; refusal = ""; });

describe("Download or erase their data", () => {
  it("downloads the beneficiary's data as a file and says so", () => {
    click("export");
    expect(made).toEqual([{ download: "PRS-0001-data.json", clicked: true }]);
    expect(note.textContent).toBe("Downloaded PRS-0001-data.json.");
  });
  it("asks for the legal reason first: without one the record is to be removed and kept instead", async () => {
    why.value = ""; box.value = "PRS-0001";
    click("erase"); await flush();
    expect(note.textContent).toContain("Give the legal reason for erasing first");
    expect([asked, sent.length]).toEqual(["", 0]);
  });
  it("asks for the ID to be typed before anything else, and erases nothing", async () => {
    click("erase"); await flush();
    expect(note.textContent).toContain("Type PRS-0001 in the box first");
    expect([asked, sent.length]).toEqual(["", 0]);
  });
  it("then asks are you sure with what will be lost, and erases nothing on No", async () => {
    box.value = "PRS-0001"; sure = false;
    click("erase"); await flush();
    expect(asked).toContain("Erase Sample Child (PRS-0001) for good?");
    expect(asked).toContain("This cannot be undone");
    expect(sent.length).toBe(0);
  });
  it("erases on Yes, and says a refusal beside the button", async () => {
    box.value = "PRS-0001";
    click("erase"); await flush();
    expect(sent).toEqual([{ action: "ben-erase", id: "PRS-0001", confirm: "PRS-0001", reason: "Court order (invented)" }]);
    (await import("../state")).state.benWin = { open: true, id: "PRS-0001", kind: "person" } as never; // the window closed after the erase: open it again
    refusal = "Release the gift first.";
    click("erase"); await flush();
    expect(note.textContent).toBe("Release the gift first.");
  });
});

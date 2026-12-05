/**
 * templates-handler.test.ts
 *
 * What it does: tests the server side of the report and feedback templates (DECISIONS 350) through /api/outcomes: refused while the feature is off, refused for a person who may not change the setup, saved and read back, refused in plain words for an unknown field, cleaned of scripts, kept in the change log, never given to a partner, and the beneficiary details switched on for the report.
 * Who calls it: vitest. Depends on: handlers.ts, the store and the pure rules in modules/22-templates. Invented data only.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { starterOutcomeTypes } from "../05-outcomes/outcome-types";
import { handleConfig, handleDemoLogin, handleLaunch, handleOutcomes, type Deps, type HttpRequest } from "./handlers";
import { signToken } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000, now = NOW_MS / 1000;
let n = 0;
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const as = (cookie: string, over: Partial<HttpRequest> = {}): HttpRequest => req({ headers: { cookie }, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;
const GOOD = { action: "tpl-save", name: "Spring report", kind: "report", subject: "Hello {{supporter}}", html: '<p>Hi {{supporter}}</p><a href="{{report_link}}">Open</a>' };

let d: Deps, staff: string;
const post = (cookie: string, body: unknown) => handleOutcomes(as(cookie, { method: "POST", body }), d);
const read = async (cookie = staff) => (await handleOutcomes(as(cookie), d)).body as { templates: { records: { id: string; name: string; html: string; version: number }[] } };
const login = async (name: string, perms: string[]) => cookieOf(await handleLaunch(req({ query: { token: signToken(SECRETS.launch, { typ: "launch", jti: `L${++n}`, sub: `u${n}`, name, org: "demo", perms, iat: now, exp: now + 60 }) } }), d));

beforeEach(async () => {
  d = { store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true };
  await d.store.putConfig("demo", { ...defaultConfig(), orgKind: "test" } as never);
  staff = await login("Sam Manager", Object.values(P));
});
const on = () => post(staff, { action: "feature-set", id: "templates", on: true });

describe("while the feature is off, and who may use it", () => {
  it("refuses every template request until the feature is switched on", async () => {
    const r = await post(staff, GOOD);
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toContain("not switched on");
    expect((await read()).templates.records).toEqual([]);
  });

  it("refuses a person who may not change the setup, even with the feature on", async () => {
    await on();
    const worker = await login("Wes Worker", [P.access, P.viewWorkOrders]);
    expect((await post(worker, GOOD)).status).toBe(403);
    expect((await read()).templates.records).toEqual([]);
  });
});

describe("saving, reading and the refusals", () => {
  beforeEach(async () => { await on(); });

  it("saves a template, answers with the whole picture, and keeps it", async () => {
    const r = await post(staff, GOOD);
    expect(r.status).toBe(200);
    const body = r.body as { templates: { records: { id: string; version: number }[] }; templateNote: { id: string; message: string; warnings: string[] } };
    expect(body.templates.records).toMatchObject([{ id: "TPL-0001", version: 1 }]);
    expect(body.templateNote).toEqual({ id: "TPL-0001", message: "Saved.", warnings: [] });
    expect((await d.store.getConfig("demo"))?.templates?.records).toHaveLength(1);
    expect((await read()).templates.records[0]?.name).toBe("Spring report");
  });

  it("raises the version on a change, and removes a template", async () => {
    await post(staff, GOOD);
    await post(staff, { ...GOOD, id: "TPL-0001", subject: "New {{benefit}}" });
    expect((await read()).templates.records[0]?.version).toBe(2);
    await post(staff, { action: "tpl-remove", id: "TPL-0001" });
    expect((await read()).templates.records).toEqual([]);
  });

  it("refuses an unknown field in plain words and saves nothing", async () => {
    const r = await post(staff, { ...GOOD, html: "<p>{{supporter_email}}</p>" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.body)).toContain("{{supporter_email}} is not a field Amal Platform knows");
    expect((await read()).templates.records).toEqual([]);
  });

  it("keeps only the cleaned HTML and says what it removed", async () => {
    const r = await post(staff, { ...GOOD, html: GOOD.html + '<script>alert(1)</script><img src="x" onerror="y()">' });
    expect((r.body as { templateNote: { warnings: string[] } }).templateNote.warnings).toEqual(["Removed a script.", "Removed an image that is not an https link.", "Removed an event handler (onerror)."]);
    expect((await read()).templates.records[0]?.html).toBe(GOOD.html + "<img>");
  });

  it("adds the nine starters, never twice, and resets one", async () => {
    await post(staff, { action: "tpl-starters" });
    const names = (await read()).templates.records.map((t) => t.name);
    expect(names).toHaveLength(9);
    expect(names.slice(0, 2)).toEqual(["Sponsorship progress report", "Delivered once report"]);
    expect(JSON.stringify((await post(staff, { action: "tpl-starters" })).body)).toContain("already there");
    await post(staff, { action: "tpl-save", id: "TPL-0001", name: "Sponsorship progress report", kind: "report", subject: "Mine", html: "<p>{{report_link}}</p>" });
    await post(staff, { action: "tpl-reset", id: "TPL-0001" });
    expect((await read()).templates.records[0]).toMatchObject({ version: 3 });
    expect((await post(staff, { action: "tpl-reset", id: "TPL-0099" })).status).toBe(400);
  });

  it("accepts a beneficiary detail only once it is switched on for the report, and never an unsafe one", async () => {
    const detail = { ...GOOD, html: GOOD.html + "<p>{{beneficiary.school_year}}</p>" };
    expect((await post(staff, detail)).status).toBe(400);
    const types = starterOutcomeTypes();
    const first = types[0]!;
    await d.store.putConfig("demo", { ...(await d.store.getConfig("demo"))!, outcomeTypes: [{ ...first, fields: [{ id: "school-year", label: "School year", kind: "text", required: false, inReport: true }, { id: "phone", label: "Phone", kind: "text", required: false, inReport: true }] }] } as never);
    expect((await post(staff, detail)).status).toBe(200);
    expect((await post(staff, { ...GOOD, name: "Two", html: GOOD.html + "<p>{{beneficiary.phone}}</p>" })).status).toBe(400);
  });

  it("writes the change to the change log, with the old wording kept when a template is edited", async () => {
    await post(staff, GOOD);
    await post(staff, { ...GOOD, id: "TPL-0001", subject: "Second subject" });
    const log = (await d.store.listChanges("demo", 20)).filter((c) => c.section === "templates");
    expect(log.map((c) => c.change).sort()).toEqual(["added", "added", "removed"]);
    expect(JSON.stringify(log)).toContain("Hello {{supporter}}");
    expect(log.every((c) => c.by === "Sam Manager")).toBe(true);
  });
});

describe("what a partner can reach", () => {
  it("never sees a template: not the list, not a name, not a word of the HTML", async () => {
    await on();
    await post(staff, GOOD);
    await d.store.putConfig("demo", { ...(await d.store.getConfig("demo"))!, projects: [{ id: "p1", name: "Alpha Trust", aliases: [] }] as never });
    const partner = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const r = await handleOutcomes(as(partner), d);
    expect(r.status).toBe(200);
    // The feature switches are shared with the partner screen (a flag such as "templates":true); the templates themselves are not.
    expect(JSON.stringify(r.body)).not.toMatch(/Spring report|TPL-0001|report_link|"templates":\{|"records":\[\{"id":"TPL/);
    expect((await post(partner, GOOD)).status).toBeGreaterThanOrEqual(400);
    expect((await read()).templates.records).toHaveLength(1);
  });
});

describe("a workflow's template choice (DECISIONS 351)", () => {
  const save = (frameworks: unknown) => handleConfig(as(staff, { method: "PUT", body: { categories: [], itemMap: {}, frameworks, itemFramework: {} } }), d);
  const fw = { id: "water-pump", name: "Water pump", unit: "pump", cycle: "on_delivery", reportType: "Handover report", unitsPerBeneficiary: 1, instalment: "share_of_whole" };

  it("is saved with the setup and read back, and a choice of the wrong type is refused", async () => {
    expect((await save([{ ...fw, reportTemplate: "TPL-0002", feedbackTemplate: "TPL-0008" }])).status).toBe(200);
    const read = (await handleConfig(as(staff), d)).body as { frameworks: { reportTemplate?: string; feedbackTemplate?: string }[] };
    expect(read.frameworks[0]).toMatchObject({ reportTemplate: "TPL-0002", feedbackTemplate: "TPL-0008" });
    expect((await save([{ ...fw, reportTemplate: 5 }])).status).toBe(400);
  });

  it("keeps working when the template it names was removed: the setup still saves", async () => {
    expect((await save([{ ...fw, reportTemplate: "TPL-0404" }])).status).toBe(200);
  });
});

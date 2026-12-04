/**
 * partner-handler.test.ts
 *
 * What it does: tests the partner's sign-in and what it can reach (DECISIONS 249): the test sign-in as a partner, the partner's own slice from /api/outcomes, and that a partner sign-in is refused everywhere staff endpoints are, even when its token lists staff permissions.
 * Invented partners and children. Who calls it: vitest. Depends on: handlers.ts and the portal scope.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { PERMISSIONS as P } from "../../app/menu";
import { addBeneficiary, emptyRegister } from "../07-beneficiaries/beneficiaries";
import { handleConfig, handleDemoLogin, handleLaunch, handleMe, handleOutcomes, handlePickup, handleWorkOrders, type Deps, type HttpRequest } from "./handlers";
import { signToken, type Claims } from "./launch-token";
import { defaultConfig, memoryStore } from "./store";

const SECRETS = { launch: "launch-secret", session: "session-secret", cron: "cron-secret" };
const NOW_MS = 1_800_000_000_000;
const now = NOW_MS / 1000;
let n = 0;
const deps = (): Deps => ({ store: memoryStore(), secrets: SECRETS, nowMs: () => NOW_MS, newId: () => `id${++n}`, connector: () => null, storage: "memory", demoLogin: true });
const req = (over: Partial<HttpRequest> = {}): HttpRequest => ({ method: "GET", query: {}, headers: {}, ...over });
const as = (cookie: string, over: Partial<HttpRequest> = {}): HttpRequest => req({ headers: { cookie }, ...over });
const cookieOf = (r: { headers?: Record<string, string> }): string => (r.headers?.["set-cookie"] ?? "").split(";")[0] as string;

let d: Deps;
beforeEach(async () => {
  d = deps();
  let register = emptyRegister();
  for (const [name, partnerId] of [["Amina Khan", "p1"], ["Bilal Ahmed", "p2"]] as const) {
    const r = addBeneficiary(register, "person", { name, partnerId, idNumber: `B-${name}` }, false, "2026-11-01");
    if ("error" in r) throw new Error(r.error);
    register = r.value;
  }
  await d.store.putConfig("demo", {
    ...defaultConfig(), beneficiaries: register,
    projects: [{ id: "p1", name: "Alpha Trust", fundingNote: "private" }, { id: "p2", name: "Beta Trust" }] as never,
    giftProjects: [{ id: "g1", name: "Project one", crmNames: [], partnerIds: ["p1"] }, { id: "g2", name: "Project two", crmNames: [], partnerIds: ["p2"] }] as never,
  });
});

describe("test sign-in as a partner", () => {
  it("signs in as that partner and says so", async () => {
    const r = await handleDemoLogin(req({ query: { partner: "p1" } }), d);
    expect(r.status).toBe(302);
    expect((await handleMe(as(cookieOf(r)), d)).body).toMatchObject({ partner: "p1", perms: ["outcomes.access", "outcomes.partner", "outcomes.partner_field", "outcomes.partner_manage", "outcomes.partner_users"] }); // the partner's Administrator (DECISIONS 421)
  });

  it("does not exist where the test sign-in is off", async () => {
    expect((await handleDemoLogin(req({ query: { partner: "p1" } }), { ...d, demoLogin: false })).status).toBe(404);
  });
});

describe("what a partner can reach", () => {
  it("gets only its own slice from /api/outcomes", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const r = await handleOutcomes(as(c), d);
    expect(r.status).toBe(200);
    const body = r.body as { partner: { id: string }; beneficiaries: { name: string }[]; giftProjects: { id: string }[] };
    expect(body.partner.id).toBe("p1");
    expect(body.beneficiaries.map((b) => b.name)).toEqual(["Amina Khan"]);
    expect(body.giftProjects.map((g) => g.id)).toEqual(["g1"]);
    expect(JSON.stringify(r.body)).not.toMatch(/Bilal|private/);
  });

  it("cannot change anything, nor reach staff endpoints", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    expect((await handleOutcomes(as(c, { method: "POST", body: { action: "auto" } }), d)).status).toBe(400); // only accepting or refusing its own gifts is open
    expect((await handleConfig(as(c), d)).status).toBe(403);
    expect((await handleWorkOrders(as(c), d)).status).toBe(403);
  });

  it("is still a partner when its token lists staff permissions: they are removed at sign-in", async () => {
    const claims: Claims = { typ: "launch", jti: "L1", sub: "u9", name: "A partner user", org: "demo", perms: Object.values(P), partner: "p1", iat: now, exp: now + 60 };
    const r = await handleLaunch(req({ query: { token: signToken(SECRETS.launch, claims) } }), d);
    const c = cookieOf(r);
    expect((await handleMe(as(c), d)).body).toMatchObject({ partner: "p1", perms: ["outcomes.access"] });
    expect((await handleConfig(as(c), d)).status).toBe(403);
    expect((await handleWorkOrders(as(c), d)).status).toBe(403);
  });

  it("lets a partner accept or refuse its own gifts, saved with its name, and nothing else", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const gift = (key: string, partnerId: string) => ({ key, partnerId, giftProjectId: "g1", itemId: "S", parts: 1, how: "auto" as const, at: "2026-11-01T00:00:00Z", batch: 1 });
    await d.store.putConfig("demo", { ...cfg, assignments: { records: [gift("sub:1", "p1"), gift("sub:2", "p1"), gift("sub:3", "p2")] } });
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const post = (body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const yes = await post({ action: "cnf-confirm", key: "sub:1" });
    expect(yes.status).toBe(200);
    expect(yes.body).toMatchObject({ message: "Accepted.", confirmations: [{ key: "sub:1", answer: "confirmed", by: "Demo partner" }] });
    expect((await post({ action: "cnf-reject", key: "sub:2" })).status).toBe(400); // a refusal needs a reason
    const no = await post({ action: "cnf-reject", key: "sub:2", reason: "No capacity" });
    expect(no.body).toMatchObject({ confirmations: [{ key: "sub:1" }, { key: "sub:2", answer: "rejected", reason: "No capacity" }] });
    expect((await post({ action: "cnf-confirm", key: "sub:3" })).status).toBe(400); // another partner's gift
    expect((await post({ action: "cnf-reset" })).status).toBe(400);
    expect((await post({ action: "ben-add", name: "Someone" })).status).toBe(400);
    const saved = (await d.store.getConfig("demo"))!.confirmations!.records;
    expect(saved.map((r) => r.key)).toEqual(["sub:1", "sub:2"]);
  });

  it("gives a partner the details of its own gifts, with the tribute, and never a donor or any money (DECISIONS 259)", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const gift = (key: string, partnerId: string) => ({ key, partnerId, giftProjectId: "g1", itemId: "S", parts: 2, how: "auto" as const, at: "2026-11-01T00:00:00Z", batch: 1 });
    await d.store.putConfig("demo", { ...cfg, assignments: { records: [gift("L1", "p1"), gift("L2", "p2")] } });
    const order = (key: string, tribute: string) => ({ key, lineId: key, transactionRef: "T-SECRET", paidDate: "2026-10-05", supporterId: "DONOR-1", supporterName: "Private Donor", group: "Secret Group", itemId: "S", itemName: "Small Pump", amount: 30, quantity: 1, intention: "Memory", cause: "Water", tribute, subscriptionId: "", instalmentNumber: "", instalmentCount: "", categoryId: "water", status: "ready" });
    await d.store.saveWorkOrders("demo", [order("L1", "For Aisha") as never, order("L2", "Someone else's tribute") as never]);
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const r = await handleOutcomes(as(c), d);
    const body = r.body as { gifts: Record<string, { tribute: string; units: number }> };
    expect(Object.keys(body.gifts)).toEqual(["L1"]);
    expect(body.gifts["L1"]).toMatchObject({ tribute: "For Aisha", units: 2 });
    const all = JSON.stringify(r.body);
    for (const secret of ["Private Donor", "DONOR-1", "Secret Group", "T-SECRET", "Someone else"]) expect(all).not.toContain(secret);
  });

  it("lets a partner add and complete its own beneficiaries, and the waiting list enrols them by itself (DECISIONS 260)", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    await d.store.putConfig("demo", { ...cfg, beneficiaries: emptyRegister(), giftProjects: [{ id: "g1", name: "Orphan homes", crmNames: [], partnerIds: ["p1"], itemIds: ["S"], enrolAuto: true, clusters: [{ id: "c1", name: "Home", label: "Home", parentId: "", place: "", capacity: 1, status: "active" }] }, { id: "g2", name: "Other project", crmNames: [], partnerIds: ["p2"] }] as never });
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const post = (body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const full = { action: "ben-add", name: "Amina Khan", dob: "2016-04-02", guardian: "A mother", idNumber: "B-1", targetProjectId: "g1" };

    const first = await post(full);
    expect(first.status).toBe(200);
    const body = first.body as { message: string; beneficiaries: { id: string; name: string; partnerId: string; eligibility: string }[]; enrolments: { beneficiaryId: string; auto?: boolean }[] };
    expect(body.message).toBe("Added Amina Khan (PRS-0001). Enrolled in Orphan homes."); // complete, and there was room
    expect(body.beneficiaries[0]).toMatchObject({ partnerId: "p1", eligibility: "ready" });
    expect(body.enrolments).toMatchObject([{ beneficiaryId: "PRS-0001", auto: true }]);

    const waiting = await post({ ...full, name: "Bilal Ahmed", idNumber: "B-2", guardian: "" }); // incomplete, and the home is full anyway
    expect((waiting.body as { message: string }).message).toBe("Added Bilal Ahmed (PRS-0002). Add guardian before they can join the waiting list for Orphan homes.");
    const done = await post({ action: "ben-set", id: "PRS-0002", name: "Bilal Ahmed", targetProjectId: "g1", guardian: "An uncle" });
    expect((done.body as { message: string }).message).toBe("Saved Bilal Ahmed (PRS-0002). The record is complete, so they are on the waiting list for Orphan homes.");

    expect((await post({ ...full, name: "Chand", idNumber: "B-3", targetProjectId: "g2" })).status).toBe(400); // a project the partner does not deliver
    const saved = (await d.store.getConfig("demo"))!.beneficiaries!.records;
    expect(saved.map((b) => [b.id, b.partnerId])).toEqual([["PRS-0001", "p1"], ["PRS-0002", "p1"]]);
  });

  it("adds many beneficiaries from a CSV in one request, lists the rows it could not add, and runs the waiting list once (DECISIONS 271)", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const other = cfg.beneficiaries!.records.find((b) => b.partnerId === "p2")!;
    await d.store.putConfig("demo", { ...cfg, giftProjects: [{ id: "g1", name: "Orphan homes", crmNames: [], partnerIds: ["p1"], itemIds: ["S"], enrolAuto: true, clusters: [{ id: "c1", name: "Home", label: "Home", parentId: "", place: "", capacity: 1, status: "active" }] }] as never });
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const post = (body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const good = (name: string, id: string, extra: Record<string, string> = {}) => ({ name, dob: "2016-04-02", guardian: "A mother", idNumber: id, ...extra });
    const r = await post({ action: "ben-add-many", targetProjectId: "g1", allowSimilar: false, rows: [{ line: 2, values: good("Zara Malik", "B-1") }, { line: 3, values: { name: "X", dob: "bad" } }, { line: 4, values: good("Yusuf Raza", "B-2", { guardian: "" }) }, { line: 5, values: good("Chand Ali", other.idNumber || "B-SAME") }, { line: 6, values: good("Dana Shah", "B-4", { targetProjectId: "not-mine" }) }] });
    expect(r.status).toBe(200);
    const body = r.body as { message: string; upload: { added: number; addedLines: number[]; skipped: { line: number; error: string }[] }; beneficiaries: { id: string }[] };
    expect(body.upload.addedLines).toEqual([2, 4]); // the rows added, so the window can remove them from its list
    expect(body.upload.added).toBe(2);
    expect(body.upload.skipped.map((x) => x.line)).toEqual([3, 6, ...(other.idNumber ? [5] : [])].sort((a, b) => a - b).filter((l, i, all) => all.indexOf(l) === i));
    expect(body.message).toBe(`Added 2 beneficiaries: 1 enrolled, 0 on the waiting list, 1 needing details. ${body.upload.skipped.length} not added.`);
    const saved = (await d.store.getConfig("demo"))!.beneficiaries!.records.filter((b) => b.partnerId === "p1").map((b) => b.name);
    expect(saved).toEqual(expect.arrayContaining(["Zara Malik", "Yusuf Raza"]));
    expect(saved).not.toContain("Chand Ali"); // refused: another partner's person
    if (other.idNumber) expect(JSON.stringify(body.upload.skipped)).not.toContain(other.name); // never describes another partner's record
    expect((await post({ action: "ben-add-many", rows: [] })).status).toBe(400);
    expect((await post({ action: "ben-add-many", rows: [{ line: 2, values: { name: 5 } }] })).status).toBe(400); // a malformed row is not understood
  });

  it("lets a partner remove a beneficiary it entered: out of its lists, kept by the organisation (DECISIONS 508)", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const post = (body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const added = await post({ action: "ben-add", name: "Sample Removable", targetProjectId: "g1" });
    expect(added.status).toBe(200);
    const mine = (await d.store.getConfig("demo"))!.beneficiaries!.records.find((b) => b.name === "Sample Removable")!;
    expect(mine.enteredBy).toBe("partner");
    expect((await post({ action: "ben-remove", id: mine.id })).status).toBe(400); // a reason is always given
    const gone = await post({ action: "ben-remove", id: mine.id, reason: "mistake" });
    expect(gone.status).toBe(200);
    expect(JSON.stringify(gone.body)).not.toContain("Sample Removable"); // it has left the partner's own page
    const reg = (await d.store.getConfig("demo"))!.beneficiaries!;
    expect(reg.records.some((b) => b.id === mine.id)).toBe(false);
    expect(reg.kept!.find((k) => k.record.id === mine.id)).toMatchObject({ reason: "mistake", side: "partner", record: { name: "Sample Removable" } });
    // a record the organisation entered and gave to this partner is not the partner's to remove
    const staffs = reg.records.find((b) => b.partnerId === "p1" && (b.enteredBy ?? (b.partnerRef !== "" ? "partner" : "staff")) === "staff");
    if (staffs) expect(((await post({ action: "ben-remove", id: staffs.id, reason: "mistake" })).body as { error: string }).error).toContain("entered by the organisation");
  });

  it("does not let a partner touch another partner's beneficiary, or remove another partner's", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const other = cfg.beneficiaries!.records.find((b) => b.partnerId === "p2")!;
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const post = (body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    expect((await post({ action: "ben-set", id: other.id, name: "Hacked", targetProjectId: "g1" })).status).toBe(400);
    expect((await post({ action: "ben-remove", id: other.id })).status).toBe(400);
    expect((await d.store.getConfig("demo"))!.beneficiaries!.records.find((b) => b.id === other.id)!.name).toBe(other.name);
  });

  it("gives 404 for a partner that no longer exists", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "gone" } }), d));
    expect((await handleOutcomes(as(c), d)).status).toBe(404);
  });

  it("keeps staff out of the partner view: a staff sign-in gets the whole picture from the same address", async () => {
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const body = (await handleOutcomes(as(staff), d)).body as { beneficiaries: { records: unknown[] } };
    expect(body.beneficiaries.records).toHaveLength(2);
  });
});

describe("place suggestions for the Area pickers (DECISIONS 274)", () => {
  const found = { features: [{ properties: { osm_type: "N", osm_id: 1, osm_key: "place", osm_value: "city", name: "Kasur", state: "Punjab", country: "Pakistan", countrycode: "PK" }, geometry: { coordinates: [74.4, 31.1] } }] };
  const withFetch = (): Deps => ({ ...d, fetch: async () => ({ ok: true, json: async () => found }) });

  it("answers a partner and staff alike, and only when signed in", async () => {
    const pc = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const r = await handleOutcomes(as(pc, { query: { places: "Kasur Unique" } }), withFetch());
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ places: [{ id: "osm:N1", name: "Kasur" }] });
    expect((await handleOutcomes(req({ query: { places: "Kasur" } }), withFetch())).status).toBe(401);
  });
});

describe("saving a beneficiary with a checked place (DECISIONS 274)", () => {
  it("keeps the place in the organisation's list once, and the id on the beneficiary", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const place = { id: "osm:N1", name: "Kasur", district: "", region: "Punjab", country: "Pakistan", countryCode: "PK", lat: 31.1, lon: 74.4 };
    const post = (name: string) => handleOutcomes(as(c, { method: "POST", body: { action: "ben-add", name, area: "Kasur, Punjab, Pakistan", locationId: "osm:N1", location: place, targetProjectId: "g1" } }), d);
    expect((await post("Chand Bibi")).status).toBe(200);
    expect((await post("Dawood Ali")).status).toBe(200);
    const cfg = (await d.store.getConfig("demo"))!;
    expect(cfg.locations).toEqual([place]);
    expect(cfg.beneficiaries!.records.filter((b) => b.locationId === "osm:N1")).toHaveLength(2);
  });
});

describe("staff: places in the register and the Areas page (DECISIONS 275)", () => {
  const place = { id: "osm:N1", name: "Kasur", district: "", region: "Punjab", country: "Pakistan", countryCode: "PK", lat: 31.1, lon: 74.4 };
  it("one choice gives every beneficiary who typed the area the place, and the places come back with the reply", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const reg = { ...cfg.beneficiaries!, records: cfg.beneficiaries!.records.map((b) => ({ ...b, area: "kasur" })) };
    await d.store.putConfig("demo", { ...cfg, beneficiaries: reg });
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const r = await handleOutcomes(as(staff, { method: "POST", body: { action: "ben-area", area: "Kasur", location: place } }), d);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ warning: "2 records now have the place Kasur.", locations: [place] });
    expect((await d.store.getConfig("demo"))!.beneficiaries!.records.every((b) => b.locationId === "osm:N1")).toBe(true);
    expect((await handleOutcomes(as(staff, { method: "POST", body: { action: "ben-area", area: "Kasur", location: { id: "bad" } } }), d)).status).toBe(400);
  });
});

describe("partner costs (DECISIONS 280)", () => {
  const cost = { action: "cost-add", date: "2026-11-20", category: "Marketing", amount: "100", currency: "GBP", projectId: "g1", note: "Flyers" };
  it("lets a partner record, correct and remove its own costs, and see only those", async () => {
    const c1 = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const c2 = cookieOf(await handleDemoLogin(req({ query: { partner: "p2" } }), d));
    const post = (c: string, body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const added = await post(c1, cost);
    expect(added.body).toMatchObject({ message: "Cost recorded.", costs: [{ id: "PC-0001", partnerId: "p1", amount: 100 }] });
    expect((await post(c1, { ...cost, id: "PC-0001", action: "cost-set", amount: "250" })).body).toMatchObject({ costs: [{ amount: 250 }] });
    expect((await post(c2, { ...cost, projectId: "g2" })).body).toMatchObject({ costs: [{ id: "PC-0002", partnerId: "p2" }] }); // the other partner sees only its own
    expect(JSON.stringify((await handleOutcomes(as(c1), d)).body)).not.toContain("PC-0002");
    expect((await post(c2, { action: "cost-remove", id: "PC-0001" })).status).toBe(400); // not its own
    expect((await post(c1, { ...cost, projectId: "g2" })).status).toBe(400); // not its own project
    expect((await post(c1, { action: "cost-remove", id: "PC-0001" })).body).toMatchObject({ message: "Cost removed.", costs: [] });
  });
  it("shows staff every partner's costs", async () => {
    const c1 = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    await handleOutcomes(as(c1, { method: "POST", body: cost }), d);
    const staff = cookieOf(await handleDemoLogin(req(), d));
    expect((await handleOutcomes(as(staff), d)).body).toMatchObject({ partnerCosts: [{ id: "PC-0001" }] });
  });
});

describe("the partner changes its own profile (DECISIONS 281)", () => {
  it("saves its contacts and reporting, and nothing that is the organisation's, in the one record staff see", async () => {
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const r = await handleOutcomes(as(c, { method: "POST", body: { action: "profile-set", contacts: [{ name: "Amina Khan", email: "amina@example.org" }], reportVia: "WhatsApp", name: "Hacked" } }), d);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ message: "Profile saved.", partner: { name: "Alpha Trust", reportVia: "WhatsApp", contacts: [{ name: "Amina Khan" }] } });
    const saved = (await d.store.getConfig("demo"))!.projects!.find((p) => p.id === "p1")!;
    expect(saved).toMatchObject({ name: "Alpha Trust", fundingNote: "private", reportVia: "WhatsApp" }); // the same record MWF reads, MWF's fields untouched
    expect((await handleOutcomes(as(c, { method: "POST", body: { action: "profile-set", contacts: [{ name: "A", email: "bad" }] } }), d)).status).toBe(400);
  });
});

describe("a gift marked Priority (DECISIONS 284)", () => {
  it("is marked and unmarked by staff, kept in the setup and returned with the reply", async () => {
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const post = (body: unknown) => handleOutcomes(as(staff, { method: "POST", body }), d);
    expect((await post({ action: "gift-priority", key: "sub:SUB-1", on: true })).body).toMatchObject({ priorityGifts: ["sub:SUB-1"], warning: "Marked as priority: assigned and allocated first." });
    expect((await d.store.getConfig("demo"))!.priorityGifts).toEqual(["sub:SUB-1"]);
    expect((await post({ action: "gift-priority", key: "sub:SUB-1", on: false })).body).toMatchObject({ priorityGifts: [] });
    expect((await post({ action: "gift-priority", key: "", on: true })).status).toBe(400);
    const partner = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    expect((await handleOutcomes(as(partner, { method: "POST", body: { action: "gift-priority", key: "x", on: true } }), d)).status).toBe(400); // a partner cannot mark one
  });
});

describe("several gifts marked Priority at once (DECISIONS 288)", () => {
  it("takes a list of keys, and says how many", async () => {
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const post = (body: unknown) => handleOutcomes(as(staff, { method: "POST", body }), d);
    expect((await post({ action: "gift-priority", keys: ["sub:A", "B", "", 7], on: true })).body).toMatchObject({ priorityGifts: ["sub:A", "B"], warning: "Marked 2 gifts as priority: assigned and allocated first." });
    expect((await post({ action: "gift-priority", keys: ["B"], on: false })).body).toMatchObject({ priorityGifts: ["sub:A"], warning: "Priority taken away." });
  });
});

describe("costs for a benefit, and the agreed rate (DECISIONS 290)", () => {
  it("accepts a benefit on the partner's profile and refuses one it does not deliver, and sends the partner its own rate", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    await d.store.putConfig("demo", { ...cfg, projects: cfg.projects!.map((p) => (p.id === "p1" ? { ...p, itemIds: ["PUMP"], benefitTerms: { PUMP: { costPerUnit: 250, currency: "GBP", inclusive: false } } } : p.id === "p2" ? { ...p, itemIds: ["WELL"], benefitTerms: { WELL: { costPerUnit: 999 } } } : p)) as never });
    const c1 = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const cost = { action: "cost-add", date: "2026-11-20", category: "Travel", amount: "40", currency: "GBP", projectId: "g1", itemId: "PUMP", note: "Transport" };
    const ok = await handleOutcomes(as(c1, { method: "POST", body: cost }), d);
    expect(ok.body).toMatchObject({ costs: [{ itemId: "PUMP" }], partner: { benefitTerms: { PUMP: { costPerUnit: 250, currency: "GBP", inclusive: false } } } });
    expect(JSON.stringify(ok.body)).not.toContain("999"); // another partner's rate
    expect((await handleOutcomes(as(c1, { method: "POST", body: { ...cost, itemId: "WELL" } }), d)).status).toBe(400);
  });
});

describe("the limit on wrong sign-in tries (DECISIONS 291)", () => {
  it("stops sign-in after too many wrong tries from one address, even with the right password, and says so", async () => {
    const { signInLimit, accountLimit } = await import("./guard");
    const { handleSignIn } = await import("./signin-handler");
    const { addLogin } = await import("./logins");
    const cfg = (await d.store.getConfig("demo"))!;
    const made = addLogin([], { email: "amina@example.org", name: "Amina", role: "partner", partnerId: "p1", password: "correct horse battery" }, ["p1"]);
    if ("error" in made) throw new Error(made.error);
    await d.store.putConfig("demo", { ...cfg, logins: made.value });
    const attempt = (password: string) => handleSignIn(req({ method: "POST", headers: { "x-forwarded-for": "203.0.113.77" }, body: { email: "amina@example.org", password } }), d);
    for (let i = 0; i < 8; i++) expect((await attempt("wrong")).status).toBe(401);
    const blocked = await attempt("correct horse battery");
    expect(blocked.status).toBe(429);
    expect(blocked.headers?.["retry-after"]).toBeDefined();
    signInLimit.clear("login|203.0.113.77"); accountLimit.clear("acct|amina@example.org");
    expect((await attempt("correct horse battery")).status).toBe(200);
  });
});

describe("the allocation order is a setting (DECISIONS 293)", () => {
  it("is saved by staff, repaired when damaged, and returned with the reply; a partner cannot change it", async () => {
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const post = (c: string, body: unknown) => handleOutcomes(as(c, { method: "POST", body }), d);
    const r = await post(staff, { action: "alloc-steps", steps: [{ id: "fill", on: true }, { id: "own", on: false }] });
    expect(r.body).toMatchObject({ allocationSteps: [{ id: "fill", on: true }, { id: "own", on: false }, { id: "priority", on: true }], warning: expect.stringContaining("Allocation order saved") });
    expect((await d.store.getConfig("demo"))!.allocationSteps).toEqual([{ id: "fill", on: true }, { id: "own", on: false }, { id: "priority", on: true }]);
    expect((await post(staff, { action: "alloc-steps", steps: "rubbish" })).body).toMatchObject({ allocationSteps: [{ id: "own", on: true }, { id: "priority", on: true }, { id: "fill", on: true }] });
    const partner = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    expect((await post(partner, { action: "alloc-steps", steps: [] })).status).toBe(400);
  });
});

describe("place searches are limited per person (DECISIONS 295)", () => {
  it("answers 429 after 40 searches in a minute from one person, and not for another person", async () => {
    const found = { features: [] };
    const dd: Deps = { ...d, fetch: async () => ({ ok: true, json: async () => found }) };
    const a = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const b = cookieOf(await handleDemoLogin(req({ query: { partner: "p2" } }), d));
    let last = 200;
    for (let i = 0; i < 41; i++) last = (await handleOutcomes(as(a, { query: { places: `Kas${i}x` } }), dd)).status;
    expect(last).toBe(429);
    expect((await handleOutcomes(as(b, { query: { places: "Kasur" } }), dd)).status).toBe(200);
  });
});


describe("the partner inbox and the automatic work (decision 326)", () => {
  const msg = (id: string, partnerId: string) => ({ id, partnerId, at: "2026-12-01T00:00:00Z", kind: "reminder" as const, title: "Answers due soon", text: "1 gift to accept or refuse is due by 02/12/26.", read: false });
  it("gives a partner only its own messages, and lets it mark only its own as read", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    await d.store.putConfig("demo", { ...cfg, partnerMessages: [msg("m1", "p1"), msg("m2", "p2")] });
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const read = await handleOutcomes(as(c), d);
    expect((read.body as { messages: { id: string }[] }).messages.map((m) => m.id)).toEqual(["m1"]);
    const marked = await handleOutcomes(as(c, { method: "POST", body: { action: "msg-read", ids: "all" } }), d);
    expect((marked.body as { messages: { read: boolean }[] }).messages.every((m) => m.read)).toBe(true);
    const saved = (await d.store.getConfig("demo"))!.partnerMessages!;
    expect(saved.find((m) => m.id === "m2")?.read).toBe(false); // the other partner's message is untouched
  });
  it("lets staff set the automatic settings, and refuses a setting that makes no sense", async () => {
    const owner = cookieOf(await handleDemoLogin(req({ query: {} }), d));
    const post = (body: unknown) => handleOutcomes(as(owner, { method: "POST", body }), d);
    const ok = await post({ action: "auto-rule", key: "allocate", value: true });
    expect(ok.status).toBe(200);
    expect((await d.store.getConfig("demo"))!.autoRules).toMatchObject({ allocate: true });
    expect((await post({ action: "auto-rule", key: "remindBefore", value: 99 })).status).toBe(400);
  });
  it("runs the automatic work: leaves reminders, moves a gift unanswered past its days, tells the partner, and notes what it did", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const wo = (key: string) => ({ key, lineId: key, status: "ready", itemId: "S", itemName: "Orphan Sponsorship Monthly", subscriptionId: "", instalmentCount: "", instalmentNumber: "", paidDate: "2026-11-01", frameworkId: "wf", supporterName: "Private Donor" }) as never;
    await d.store.saveWorkOrders("demo", [wo("a"), wo("b")]);
    const fw = { id: "wf", name: "Pump", unit: "pump", cycle: "on_delivery", reportType: "", unitsPerBeneficiary: 1, confirmDays: 3, moveAfterDays: 2 };
    const gift = (key: string) => ({ key, partnerId: "p1", giftProjectId: "g1", itemId: "S", parts: 1, how: "auto" as const, at: "2026-11-01T00:00:00Z", batch: 1 });
    await d.store.putConfig("demo", { ...cfg, frameworks: [fw] as never, assignments: { records: [gift("a"), gift("b")] }, confirmations: { records: [{ key: "b", partnerId: "p1", answer: "confirmed", at: "2026-11-02T00:00:00Z", by: "P", reason: "" }] } });
    const owner = cookieOf(await handleDemoLogin(req({ query: {} }), d));
    const run = await handleOutcomes(as(owner, { method: "POST", body: { action: "auto-run" } }), d);
    expect(run.status).toBe(200);
    const after = (await d.store.getConfig("demo"))!;
    expect(after.assignments!.records.map((x) => x.key)).toEqual(["b"]); // a was unanswered long past its days, so it moved; b was accepted and stays
    expect(after.confirmations!.records.find((x) => x.key === "a")).toMatchObject({ answer: "rejected", by: "Automation" });
    expect(after.partnerMessages!.some((m) => m.kind === "moved" && m.partnerId === "p1")).toBe(true);
    expect(JSON.stringify(after.partnerMessages)).not.toContain("Private Donor");
    expect(after.autoLast?.text).toContain("1 gift moved");
  });
  it("runs on the daily schedule, with the cron secret, only when the organisation has it on", async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const wo = { key: "a", lineId: "a", status: "ready", itemId: "S", itemName: "Orphan Sponsorship Monthly", subscriptionId: "", instalmentCount: "", instalmentNumber: "", paidDate: "2026-11-01", frameworkId: "wf" } as never;
    await d.store.saveWorkOrders("demo", [wo]);
    const fw = { id: "wf", name: "Pump", unit: "pump", cycle: "on_delivery", reportType: "", unitsPerBeneficiary: 1, confirmDays: 3, moveAfterDays: 2 };
    const gift = { key: "a", partnerId: "p1", giftProjectId: "g1", itemId: "S", parts: 1, how: "auto" as const, at: "2026-11-01T00:00:00Z", batch: 1 };
    await d.store.putConfig("demo", { ...cfg, frameworks: [fw] as never, assignments: { records: [gift] }, autoRules: { daily: false } });
    expect((await handlePickup(req({ headers: { authorization: "Bearer wrong" } }), d)).status).toBe(401);
    const off = await handlePickup(req({ headers: { authorization: "Bearer cron-secret" } }), d);
    expect((off.body as { results: { automation: { ran: boolean } }[] }).results[0]?.automation.ran).toBe(false);
    expect((await d.store.getConfig("demo"))!.assignments!.records).toHaveLength(1); // switched off: nothing moved
    await d.store.putConfig("demo", { ...(await d.store.getConfig("demo"))!, autoRules: { daily: true } });
    const on = await handlePickup(req({ headers: { authorization: "Bearer cron-secret" } }), d);
    expect((on.body as { results: { automation: { ran: boolean } }[] }).results[0]?.automation.ran).toBe(true);
    expect((await d.store.getConfig("demo"))!.assignments!.records).toHaveLength(0); // the unanswered gift moved
    expect((await d.store.getConfig("demo"))!.autoLast?.by).toBe("Automation");
  });
  it("switches a feature for an organisation, tells the page and the partner, and the daily run respects it (decision 332)", async () => {
    const owner = cookieOf(await handleDemoLogin(req({ query: {} }), d));
    const post = (body: unknown) => handleOutcomes(as(owner, { method: "POST", body }), d);
    const on = (await post({ action: "feature-set", id: "automation", on: false })).body as { features: Record<string, boolean> };
    expect(on.features).toMatchObject({ automation: false, home: true, partnerDashboard: true }); // the others keep their defaults
    expect((await post({ action: "feature-set", id: "invented", on: true })).status).toBe(400);
    expect((await d.store.getConfig("demo"))!.features).toEqual({ automation: false });
    // the daily run does not run while its feature is off, even with the daily setting on
    expect((await handlePickup(req({ headers: { authorization: "Bearer cron-secret" } }), d)).body).toMatchObject({ results: [{ automation: { ran: false } }] });
    // a partner is told what is on, so its screen can hide what is off
    await post({ action: "feature-set", id: "partnerDashboard", on: false });
    const c = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    expect(((await handleOutcomes(as(c), d)).body as { features: Record<string, boolean> }).features["partnerDashboard"]).toBe(false);
  });
});

describe("agreements (DECISIONS 343)", () => {
  const rates = [{ itemId: "I10", rate: 40, currency: "GBP", inclusive: true }];
  const staff = async () => { const c = cookieOf(await handleLaunch(req({ query: { token: signToken(SECRETS.launch, { typ: "launch", jti: "L1", sub: "u1", name: "Sam Manager", org: "demo", perms: Object.values(P), iat: now, exp: now + 60 } as Claims) } }), d)); return c; };
  const post = (cookie: string, body: unknown) => handleOutcomes(as(cookie, { method: "POST", body }), d);

  it("lets the organisation make and send an agreement, shows the partner only its own, and lets only that partner answer", async () => {
    const s = await staff();
    const made = (await post(s, { action: "agr-create", partnerId: "p1", from: "2026-01-01", rates })).body as { agreementId: string };
    expect(made.agreementId).toBe("AGR-0001");
    const p1 = cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
    const p2 = cookieOf(await handleDemoLogin(req({ query: { partner: "p2" } }), d));
    expect(((await handleOutcomes(as(p1), d)).body as { agreements: unknown[] }).agreements).toEqual([]); // a draft is not shown
    await post(s, { action: "agr-send", id: "AGR-0001" });
    const seen = (await handleOutcomes(as(p1), d)).body as { agreements: { id: string; partnerApproved?: unknown }[]; messages: { kind: string }[] };
    expect(seen.agreements.map((a) => a.id)).toEqual(["AGR-0001"]);
    expect(seen.messages.some((m) => m.kind === "agreement")).toBe(true);
    expect(((await handleOutcomes(as(p2), d)).body as { agreements: unknown[] }).agreements).toEqual([]); // another partner sees nothing
    expect((await post(p2, { action: "agr-approve", id: "AGR-0001" })).status).toBe(400); // not its agreement
    expect((await post(p1, { action: "agr-decline", id: "AGR-0001", reason: "" })).status).toBe(400);
    const done = (await post(p1, { action: "agr-approve", id: "AGR-0001" })).body as { agreements: { partnerApproved?: unknown }[] };
    expect(done.agreements[0]?.partnerApproved).toBeDefined();
    expect((await post(p1, { action: "agr-create", partnerId: "p1", from: "2026-02-01", rates })).status).toBe(400); // a partner cannot make one
  });

  it("refuses a person without the permission to make or to approve an agreement", async () => {
    const worker = cookieOf(await handleLaunch(req({ query: { token: signToken(SECRETS.launch, { typ: "launch", jti: "L2", sub: "u2", name: "Wes Worker", org: "demo", perms: [P.access, P.viewWorkOrders, P.mapFrameworks], iat: now, exp: now + 60 } as Claims) } }), d));
    expect((await post(worker, { action: "agr-create", partnerId: "p1", from: "2026-01-01", rates })).status).toBe(403);
    const s = await staff();
    await post(s, { action: "agr-create", partnerId: "p1", from: "2000-01-01", rates });
    expect((await post(worker, { action: "agr-send", id: "AGR-0001" })).status).toBe(403); // approving for MWF needs the manager permission
  });
});

describe("a partner's own History (DECISIONS 354)", () => {
  const seed = async () => {
    const cfg = (await d.store.getConfig("demo"))!;
    const gift = (key: string, partnerId: string) => ({ key, partnerId, giftProjectId: "g1", itemId: "S", parts: 1, how: "manual" as const, at: "2026-11-01T00:00:00Z", batch: 1 });
    await d.store.putConfig("demo", { ...cfg,
      assignments: { records: [gift("L1", "p1"), gift("L2", "p2")] },
      confirmations: { records: [{ key: "L1", partnerId: "p1", answer: "confirmed", at: "2026-11-02T00:00:00Z", by: "Demo partner", reason: "" }, { key: "L2", partnerId: "p2", answer: "confirmed", at: "2026-11-02T00:00:00Z", by: "Other Partner User", reason: "" }] },
      progress: { records: [{ key: "L1", kind: "reject", id: "review", reason: "The photo is missing", at: "2026-11-05T00:00:00Z", by: "Sam Manager" }, { key: "L1", kind: "stage", id: "report", at: "2026-11-06T00:00:00Z", by: "Sam Manager" }] },
    } as never);
    const order = (key: string) => ({ key, lineId: key, transactionRef: "T-SECRET", paidDate: "2026-10-05", supporterId: "DONOR-1", supporterName: "Private Donor", group: "Secret Group", itemId: "S", itemName: "Small Pump", amount: 30, quantity: 1, intention: "Memory", cause: "Water", tribute: "", status: "ready" });
    await d.store.saveWorkOrders("demo", [order("L1") as never, order("L2") as never]);
    return cookieOf(await handleDemoLogin(req({ query: { partner: "p1" } }), d));
  };

  it("gives a partner the History of its own gift, with nobody named and nothing about the donor", async () => {
    const c = await seed();
    const r = await handleOutcomes(as(c, { query: { history: "gift:L1" } }), d);
    expect(r.status).toBe(200);
    const events = (r.body as { history: { events: { text: string; who: string; stage: string }[] } }).history.events;
    expect(events.map((e) => e.text).join("\n")).toContain("Sent back to the partner: The photo is missing");
    expect(events.every((e) => e.who === "" || e.who === "the organisation")).toBe(true);
    expect(events.map((e) => e.stage)).not.toContain("report");
    const all = JSON.stringify(r.body);
    for (const secret of ["Sam Manager", "Private Donor", "DONOR-1", "Secret Group", "T-SECRET", "Other Partner User", "Beta Trust", "Bilal"]) expect(all, secret).not.toContain(secret);
  });
  it("gives the History of a partner's own beneficiary, and a plain 404 for another partner's gift or beneficiary or an odd request", async () => {
    const c = await seed();
    const reg = (await d.store.getConfig("demo"))!.beneficiaries!.records;
    const mine = reg.find((b) => b.name === "Amina Khan")!.id, theirs = reg.find((b) => b.name === "Bilal Ahmed")!.id;
    expect((await handleOutcomes(as(c, { query: { history: `beneficiary:${mine}` } }), d)).status).toBe(200);
    for (const bad of ["gift:L2", `beneficiary:${theirs}`, "gift:nope", "gift:", "outcome:PMP-1", "nonsense", `gift:${"x".repeat(200)}`]) expect((await handleOutcomes(as(c, { query: { history: bad } }), d)).status, bad).toBe(404);
  });
  it("is not given to anyone not signed in, and a staff sign-in keeps its own History read", async () => {
    await seed();
    expect((await handleOutcomes(req({ query: { history: "gift:L1" } }), d)).status).toBe(401);
    const staff = cookieOf(await handleDemoLogin(req(), d));
    const r = await handleOutcomes(as(staff, { query: { history: JSON.stringify(["L1"]) } }), d);
    expect(r.status).toBe(200);
    expect(r.body).toHaveProperty("changes"); // the staff read, not the partner's
  });
});

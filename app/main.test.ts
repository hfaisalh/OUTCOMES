/**
 * main.test.ts
 *
 * What it does: a smoke test of the whole shell without a browser. A tiny fake page records the
 * event handlers main.ts registers, then the test "drops" and "taps" like a person would, and reads
 * the page text. It proves the screens draw and the drag and tap paths reach the routing rules.
 * Who calls it: Vitest only.
 */

import { beforeAll, describe, expect, it, vi } from "vitest";

// The person answers yes to every "are you sure" (DECISIONS 507): these tests are about what the request then does. The question itself is tested in shared/ask.test.ts.
vi.mock("./shared/ask", async (orig) => ({ ...(await orig<typeof import("./shared/ask")>()), askSure: async () => true, askRemove: async () => true, removeThen: (_what: string, act: () => unknown) => void act() }));


type Handler = (e: unknown) => void;
const handlers: Record<string, Handler[]> = {};
const shell = { innerHTML: "" };
let category = { value: "" };

beforeAll(async () => {
  vi.stubGlobal("document", {
    getElementById: (id: string) => (id === "shell" ? shell : id === "newcat" ? category : null),
    addEventListener: (type: string, h: Handler) => ((handlers[type] ??= []).push(h)),
  });
  await import("./main");
});

// A fake element that answers closest() for the one selector it carries.
const el = (attrs: Record<string, string>, matches: string[]) => ({
  dataset: attrs,
  classList: { add() {}, remove() {} },
  closest: (sel: string) => (matches.some((m) => sel.includes(m)) ? el(attrs, matches) : null),
});
const fire = (type: string, e: unknown) => (handlers[type] ?? []).forEach((h) => h(e));
const click = (attrs: Record<string, string>, match: string) => fire("click", { target: el(attrs, [match]) });

describe("the shell", () => {
  it("opens on Home, and the Gifts list has every flagged line unrouted, each with a workflow to choose", () => {
    expect(shell.innerHTML).toContain("<h1>Home</h1>");
    goTo("work-orders");
    expect(shell.innerHTML).toContain("<h1>Gifts</h1>");
    expect(shell.innerHTML).toContain("Unrouted");
    expect(shell.innerHTML).toContain('data-assign-wf="I14"');
    expect(shell.innerHTML).not.toContain("data-assign=");
    expect(shell.innerHTML).not.toContain("All categories"); // no category on the list (DECISIONS 131)
  });

  const el = (attrs: Record<string, string>, match: string) => ({ dataset: attrs, classList: { add() {}, remove() {} }, closest: (sel: string) => (sel.includes(match) ? el(attrs, match) : null) });
const goTo = (page: string): void => fire("click", { target: el({ page }, "data-page") }); // the front door is Home (decision 328), so a test that looks at a page goes there first
const toggle = (item: string, wf: string, on: boolean) => fire("change", { target: { id: "", dataset: { wfToggle: item, wf }, checked: on, value: "" } });

  it("shows the Templates page, adds the starters, opens one with its sandboxed preview, and asks twice before a removal (DECISIONS 350)", () => {
    goTo("templates");
    expect(shell.innerHTML).toContain("<h1>Templates</h1>");
    expect(shell.innerHTML).toContain("Load the full set");
    click({ tpl: "starters" }, "data-tpl");
    expect(shell.innerHTML).toContain("Sponsorship progress report");
    expect(shell.innerHTML).toContain("Feedback request");
    click({ tpl: "open", id: "TPL-0001" }, "data-tpl");
    expect(shell.innerHTML).toContain('id="tp-html"');
    expect(shell.innerHTML).toContain('sandbox=""');
    click({ tpl: "remove-ask" }, "data-tpl");
    expect(shell.innerHTML).toContain("Yes, remove it");
    click({ tpl: "remove-cancel" }, "data-tpl");
    expect(shell.innerHTML).not.toContain("Yes, remove it");
  });

  it("lists every item with a switch on the Workflows page, off for items with no workflow", () => {
    click({ page: "workflows" }, "data-page");
    expect(shell.innerHTML).toContain('data-wf-toggle="I14"');
    expect(shell.innerHTML).not.toMatch(/data-wf-toggle="I14"[^>]*checked/);
  });

  it("switches an item on for a workflow and its gifts are routed", () => {
    toggle("I14", "sponsorship-shared-parts", true);
    click({ page: "work-orders" }, "data-page");
    expect(shell.innerHTML).not.toContain('data-assign-wf="I14"');
    expect(shell.innerHTML).toContain("Animal Sacrifice");
    click({ page: "workflows" }, "data-page");
    expect(shell.innerHTML).toMatch(/data-wf-toggle="I14"[^>]*checked/);
  });

  it("locks an item that is in another workflow, and frees it when it is switched off there (DECISIONS 133)", () => {
    toggle("I14", "delivered-once", true);
    click({ wfSelect: "sponsorship-shared-parts" }, "data-wf-select");
    expect(shell.innerHTML).toMatch(/data-wf-toggle="I14"[^>]*disabled/); // in the other workflow, so locked here
    click({ wfSelect: "delivered-once" }, "data-wf-select");
    toggle("I14", "delivered-once", false);
    click({ wfSelect: "sponsorship-shared-parts" }, "data-wf-select");
    expect(shell.innerHTML).not.toMatch(/data-wf-toggle="I14"[^>]*disabled/);
  });

  it("chooses an icon from the library popup: OK keeps it, Cancel leaves it (DECISIONS 135)", () => {
    click({ page: "workflows" }, "data-page");
    click({ wfSelect: "sponsorship-shared-parts" }, "data-wf-select");
    click({ wfIconopen: "sponsorship-shared-parts" }, "data-wf-iconopen");
    expect(shell.innerHTML).toContain("wf-modal");
    click({ wfIconchoose: "tent" }, "data-wf-iconchoose");
    click({ wfIconcancel: "1" }, "data-wf-iconcancel");
    expect(shell.innerHTML).not.toContain("wf-modal");
    click({ wfIconopen: "sponsorship-shared-parts" }, "data-wf-iconopen");
    click({ wfIconchoose: "tent" }, "data-wf-iconchoose");
    click({ wfIconok: "sponsorship-shared-parts" }, "data-wf-iconok");
    expect(shell.innerHTML).not.toContain("wf-modal");
    expect(shell.innerHTML).toMatch(/data-wf-iconopen="sponsorship-shared-parts"[^>]*>[\s\S]{0,600}<path d="M2.5 20 12 4/); // the tent
  });

  it("chooses a workflow for an unrouted gift from the list", () => {
    fire("change", { target: { id: "", dataset: { assignWf: "I11" }, value: "sponsorship-shared-parts" } });
    expect(shell.innerHTML).not.toContain('data-assign-wf="I11"');
  });

  it("changes a setting of a workflow on the Workflows page", () => {
    click({ page: "workflows" }, "data-page");
    fire("change", { target: { id: "", dataset: { wfFull: "sponsorship-shared-parts" }, checked: true, value: "" } });
    click({ wfSelect: "sponsorship-shared-parts" }, "data-wf-select");
    expect(shell.innerHTML).toMatch(/checked[^>]*data-wf-full="sponsorship-shared-parts"/);
  });
});

describe("loading the CRM export files", () => {
  const sample = (n: string) => ({ name: n, text: async () => (await import("node:fs")).readFileSync(new URL(`../samples/${n}`, import.meta.url), "utf8") });

  it("chooses the files, then loads them when the button is pressed", async () => {
    click({ page: "data-files" }, "data-page"); // the upload lives in the Data area (DECISIONS 92)
    const files = [sample("export-donation-lines-sample.csv"), sample("export-catalogue-sample.csv"), sample("export-recurring-plans-sample.csv")];
    fire("change", { target: { id: "feedfile", dataset: {}, files } });
    expect(shell.innerHTML).toContain("Chosen: export-donation-lines-sample.csv");
    click({ action: "load-files" }, "data-action");
    await new Promise((r) => setTimeout(r, 20));
    expect(shell.innerHTML).toContain("Reading file 1 of 3");
    await new Promise((r) => setTimeout(r, 300));
    expect(shell.innerHTML).toContain("Loaded 7 lines from your files");
    click({ page: "work-orders" }, "data-page");
    expect(shell.innerHTML).toContain("MWF-ORP-001".slice(0, 0) + "Orphan Sponsorship Monthly");
  });

  it("says what to do when Load is pressed with no files chosen", () => {
    click({ page: "data-files" }, "data-page");
    fire("change", { target: { id: "feedfile", dataset: {}, files: [] } });
    click({ action: "load-files" }, "data-action");
    expect(shell.innerHTML).toContain("Choose the files first");
  });
});

describe("typing in a field the page does not manage", () => {
  it("does not redraw the page, so the sign-in box and button are not replaced", () => {
    shell.innerHTML = "UNTOUCHED";
    fire("change", { target: { id: "", dataset: {}, value: "typed text" } });
    expect(shell.innerHTML).toBe("UNTOUCHED");
  });
});

describe("the Data area and the icon menus (DECISIONS 92)", () => {
  it("keeps the upload and the refresh out of Gifts, and shows them under Data", () => {
    click({ page: "work-orders" }, "data-page");
    expect(shell.innerHTML).toContain("<h1>Gifts</h1>");
    expect(shell.innerHTML).not.toContain('id="feedfile"');
    expect(shell.innerHTML).toContain('data-page="data-feed"'); // the way to the Data area
    click({ page: "data-feed" }, "data-page");
    expect(shell.innerHTML).toContain("<h1>CRM connection</h1>");
    expect(shell.innerHTML).toContain('data-action="refresh"');
    expect(shell.innerHTML).toContain("How data gets into Gifts");
  });
  it("opens the settings icon menu with its pages, and the person menu with sign out or sign in, one at a time", () => {
    click({ menu: "settings" }, "data-menu");
    expect(shell.innerHTML).toContain('role="menu"');
    expect(shell.innerHTML).toContain('data-page="workflows"');
    click({ menu: "user" }, "data-menu");
    expect(shell.innerHTML).toContain('data-action="show-signin"'); // the demo is not signed in
    expect((shell.innerHTML.match(/role="menu"/g) ?? []).length).toBe(1);
    click({ menu: "user" }, "data-menu"); // a second click closes it
    expect(shell.innerHTML).not.toContain('role="menu"');
  });
  it("has the field mapping tool inside Other sources as a four step flow, not a link to a new page (DECISIONS 93)", () => {
    const tap = (attrs: Record<string, string>) => fire("click", { target: el(attrs, [".mp", "data-mp"]) });
    click({ page: "sources" }, "data-page");
    expect(shell.innerHTML).toContain("<h1>Other sources</h1>");
    expect(shell.innerHTML).toContain('class="mp-steps"');
    expect(shell.innerHTML).toContain('id="mp-file"'); // step 1: choose the file
    expect(shell.innerHTML).not.toContain("<iframe");
    expect(shell.innerHTML).toMatch(/data-n="2"[^>]*disabled/); // later steps wait for a file
    tap({ mp: "demo", kind: "salesforce" });
    expect(shell.innerHTML).toContain("Match the columns"); // a file is loaded, so it moves on
    expect(shell.innerHTML).toContain("Demo with invented sample data");
    tap({ mp: "step", n: "3" });
    expect(shell.innerHTML).toContain("Match the values");
    tap({ mp: "step", n: "4" });
    expect(shell.innerHTML).toContain("Check the result");
    expect(shell.innerHTML).toContain('data-mp="save"');
    tap({ mp: "step", n: "1" });
    expect(shell.innerHTML).toContain('id="mp-file"');
  });
});

describe("the Workflows page (DECISIONS 130, 131)", () => {
  const stageClick = (n: string) => click({ wfStage: n }, "data-wf-stage");
  it("lists the workflows, shows one as a sentence and a flow of six stages, and its items", () => {
    click({ page: "workflows" }, "data-page");
    expect(shell.innerHTML).toContain("<h1>Workflows</h1>");
    click({ wfSelect: "sponsorship-shared-parts" }, "data-wf-select");
    expect(shell.innerHTML).toContain("Sponsorship: shared parts");
    expect(shell.innerHTML).toContain('class="wf-sentence"');
    expect(shell.innerHTML).toContain("follow these set rules");
    expect(shell.innerHTML).toContain('class="fc"'); // the flow chart
    for (const n of [1, 2, 3]) expect(shell.innerHTML).toContain(`data-wf-stage="${n}"`); // work orders, assigned for implementation, report
    expect(shell.innerHTML).toContain("data-wf-toggle");
    expect(shell.innerHTML).toContain("Switch an item on");
    expect(shell.innerHTML).toContain('data-icon-item='); // item icons
    expect(shell.innerHTML).not.toContain("Category (reporting)"); // no category here
    expect(shell.innerHTML).not.toContain("What one delivery is");
  });
  it("shows the rules of the stage that is clicked, with its decisions (DECISIONS 138, 139)", () => {
    stageClick("1");
    expect(shell.innerHTML).toContain("Work orders: gift into units and shares");
    stageClick("2");
    expect(shell.innerHTML).toContain("Decision: assignment for implementation");
    stageClick("3");
    expect(shell.innerHTML).toContain("Decision: the partner confirms the batch");
    stageClick("4");
    expect(shell.innerHTML).toContain('data-wf-act="sub-add"');
    stageClick("5");
    expect(shell.innerHTML).toContain("Decision: approval");
    expect(shell.innerHTML).toContain('data-wf-act="task-add"');
    stageClick("6");
    expect(shell.innerHTML).toContain("Decision: reporting protocol");
    expect(shell.innerHTML).toContain("a stage"); // the legend
    stageClick("7");
    expect(shell.innerHTML).toContain("Decision: ask the donor for feedback");
  });
  it("turns the assignment and approval decisions on and off", () => {
    click({ page: "workflows" }, "data-page");
    click({ action: "add-starters" }, "data-action");
    click({ wfSelect: "water-pump" }, "data-wf-select");
    stageClick("2");
    fire("change", { target: { id: "", dataset: { wfFlag: "urgent", wf: "water-pump" }, checked: false, value: "" } });
    expect(shell.innerHTML).not.toMatch(/checked[^>]*data-wf-flag="urgent" data-wf="water-pump"/);
    stageClick("5");
    fire("change", { target: { id: "", dataset: { wfFlag: "approve", wf: "water-pump" }, checked: false, value: "" } });
    expect(shell.innerHTML).not.toMatch(/data-wf-flag="approve" data-wf="water-pump" checked/);
    stageClick("7");
    expect(shell.innerHTML).toContain("Decision: ask the donor for feedback");
    expect(shell.innerHTML).toMatch(/checked[^>]*data-wf-flag="feedback" data-wf="water-pump"/);
    stageClick("3");
    fire("change", { target: { id: "", dataset: { wfConfirm: "days", wf: "water-pump" }, checked: false, value: "9" } });
    expect(shell.innerHTML).toContain('data-wf-confirm="days" data-wf="water-pump" value="9"');
  });
  it("adds, changes, moves and removes the partner's stages, and sets how the assignment happens (DECISIONS 137, 138)", () => {
    click({ page: "workflows" }, "data-page");
    click({ action: "add-starters" }, "data-action");
    click({ wfSelect: "water-pump" }, "data-wf-select");
    stageClick("4");
    expect(shell.innerHTML).toContain("Basic details");
    stageClick("2");
    fire("change", { target: { id: "", dataset: { wfAssign: "water-pump" }, value: "auto", checked: false } });
    expect(shell.innerHTML).toContain('<option value="auto" selected>');
    stageClick("4");
    fire("change", { target: { id: "", dataset: { wfSub: "days", wf: "water-pump", sub: "basic-details" }, value: "5", checked: false } });
    expect(shell.innerHTML).toContain('data-wf-sub="days" data-wf="water-pump" data-sub="basic-details" value="5"');
    fire("change", { target: { id: "", dataset: { wfSub: "tell", wf: "water-pump", sub: "basic-details" }, value: "Your gift has been accepted.", checked: false } });
    expect(shell.innerHTML).toContain("Your gift has been accepted.");
    click({ wfAct: "sub-down", wf: "water-pump", sub: "basic-details" }, "data-wf-act");
    expect(shell.innerHTML.indexOf('data-sub="in-delivery"')).toBeLessThan(shell.innerHTML.indexOf('data-sub="basic-details"'));
    click({ wfAct: "sub-remove", wf: "water-pump", sub: "basic-details" }, "data-wf-act");
    expect(shell.innerHTML).not.toContain('data-sub="basic-details"');
  });
  it("adds the standard workflows with their tasks and stages, once", () => {
    click({ page: "workflows" }, "data-page");
    click({ action: "add-starters" }, "data-action");
    for (const n of ["Orphan sponsorship", "Student sponsorship", "Water pump", "House build", "Activity"]) expect(shell.innerHTML).toContain(n);
    click({ wfSelect: "orphan-sponsorship" }, "data-wf-select");
    stageClick("5");
    expect(shell.innerHTML).toContain("3 month basic check"); // a MEAL check
    stageClick("4");
    expect(shell.innerHTML).toContain("Basic details");
    click({ action: "add-starters" }, "data-action");
    expect(shell.innerHTML).toContain("already there");
  });
  it("loads the full set of templates with the standard workflows, shows each workflow its default, keeps a choice, and opens the template (DECISIONS 351)", () => {
    click({ page: "workflows" }, "data-page");
    click({ action: "add-starters" }, "data-action");
    click({ wfSelect: "orphan-sponsorship" }, "data-wf-select");
    stageClick("6");
    expect(shell.innerHTML).toContain("Default: Sponsorship progress report");
    expect(shell.innerHTML).toContain("Default: Missed payment reminder");
    expect(shell.innerHTML).toContain("Using the default: Sponsorship progress report, version 1.");
    const milestone = /<option value="(TPL-\d+)">Milestone report<\/option>/.exec(shell.innerHTML)?.[1] ?? "";
    expect(milestone).not.toBe("");
    fire("change", { target: { id: "", dataset: { wfTemplate: "orphan-sponsorship|report" }, value: milestone, checked: false } });
    expect(shell.innerHTML).toContain(`<option value="${milestone}" selected>Milestone report</option>`);
    expect(shell.innerHTML).toContain("Using your choice: Milestone report, version 1.");
    fire("change", { target: { id: "", dataset: { wfTemplate: "orphan-sponsorship|report" }, value: "", checked: false } });
    expect(shell.innerHTML).toContain("Using the default: Sponsorship progress report");
    click({ wfSelect: "water-pump" }, "data-wf-select");
    stageClick("6");
    expect(shell.innerHTML).toContain("Default: Delivered once report");
    expect(shell.innerHTML).not.toContain("Default: Missed payment reminder"); // a gift paid once cannot be behind
    stageClick("7");
    expect(shell.innerHTML).toContain("Default: Feedback request");
    click({ tplGoto: milestone }, "data-tpl-goto");
    expect(shell.innerHTML).toContain("<h1>Templates</h1>");
    expect(shell.innerHTML).toContain('id="tp-html"');
    expect(shell.innerHTML).toContain("Used by");
  });
  it("sets the type of benefit of an item, and manages the features of a type (DECISIONS 143, 146)", () => {
    click({ page: "benefits" }, "data-page");
    expect(shell.innerHTML).toContain("<h1>Benefits</h1>");
    fire("change", { target: { id: "", dataset: { kindItem: "MWF-ORP-001" }, value: "distribution", checked: false } });
    expect(shell.innerHTML).toContain('<option value="distribution" selected>Distribution</option>');
    fire("change", { target: { id: "", dataset: { kindItem: "MWF-ORP-001" }, value: "", checked: false } });
    expect(shell.innerHTML).not.toContain('<option value="distribution" selected>Distribution</option>');
    click({ kindSelect: "build" }, "data-kind-select");
    expect(shell.innerHTML).toContain("<h2>Build</h2>");
    fire("change", { target: { id: "", dataset: { kf: "prop", prop: "sensitive", kind: "build" }, checked: true, value: "" } });
    expect(shell.innerHTML).toMatch(/checked[^>]*data-kf="prop" data-prop="sensitive" data-kind="build"/);
    expect(shell.innerHTML).toContain(", changed");
    fire("change", { target: { id: "", dataset: { kf: "required", kind: "build", fieldId: "gps-location" }, checked: true, value: "" } });
    expect(shell.innerHTML).toMatch(/checked[^>]*data-kf="required" data-kind="build" data-field-id="gps-location"/);
    click({ kfAct: "field-remove", kind: "build", fieldId: "handover-date" }, "data-kf-act");
    expect(shell.innerHTML).not.toContain('data-field-id="handover-date"');
    fire("change", { target: { id: "", dataset: { kf: "prefix", kind: "build" }, checked: false, value: "bld2" } });
    expect(shell.innerHTML).toContain('data-kf="prefix" data-kind="build" value="BLD2"');
    fire("change", { target: { id: "", dataset: { kf: "dup", kind: "build", fieldId: "gps-location" }, checked: true, value: "" } });
    expect(shell.innerHTML).toMatch(/data-kf="dup" data-kind="build" data-field-id="gps-location" checked/);
    fire("change", { target: { id: "", dataset: { kf: "onend", kind: "build" }, checked: false, value: "reallocate" } });
    expect(shell.innerHTML).toContain('<option value="reallocate" selected>');
    click({ kfAct: "reset", kind: "build" }, "data-kf-act");
    expect(shell.innerHTML).toContain('data-field-id="handover-date"'); // back to the starting features
    expect(shell.innerHTML).not.toContain('data-kf-act="reset"');
  });
  it("adds an invented sample partner from the Partners page, once (DECISIONS 149)", () => {
    click({ page: "partners" }, "data-page");
    expect(shell.innerHTML).toContain("Add a sample partner");
    click({ pf: "sample" }, "[data-pf]"); // the exact selector, since "data-pf-tab" also contains "data-pf"
    expect(shell.innerHTML).toContain("Sample Orphan Care Trust");
    expect(shell.innerHTML).not.toContain("Add a sample partner");
  });
  it("creates a project in one click from a CRM name, offering the items seen on its gifts (DECISIONS 154)", () => {
    click({ page: "projects" }, "data-page");
    click({ pj: "create-now", name: "Hope for Palestine", items: "I1,I2" }, "[data-pj]");
    expect(shell.innerHTML).toContain('data-pj="open" data-id="hope-for-palestine"');
    expect(shell.innerHTML).toMatch(/Hope for Palestine<\/b><\/td>[\s\S]*?I1, I2/); // the benefits offered, by id where the item is not in the list
    expect(shell.innerHTML).toContain("No partner"); // partners are added afterwards
    expect(shell.innerHTML).toContain("fixed: Hope for Palestine"); // tied to the CRM name
  });
  it("has no Categories page in the menu any more", () => {
    click({ menu: "settings" }, "data-menu");
    expect(shell.innerHTML).not.toContain('data-page="categories"');
  });
});

describe("the side menu", () => {
  it("folds to icons and opens again, keeping every link reachable by its name", () => {
    expect(shell.innerHTML).toContain('class="app"');
    expect(shell.innerHTML).toContain('aria-label="Collapse the menu"');
    click({ action: "toggle-menu" }, "data-action");
    expect(shell.innerHTML).toContain('class="app collapsed"');
    expect(shell.innerHTML).toContain('aria-label="Expand the menu"');
    expect(shell.innerHTML).toContain('aria-expanded="false"');
    expect(shell.innerHTML).toMatch(/<a data-page="[a-z-]+" class="[^"]*" title="Gifts" aria-label="Gifts">/); // a folded link keeps its name
    click({ action: "toggle-menu" }, "data-action");
    expect(shell.innerHTML).toContain('class="app"');
  });
});

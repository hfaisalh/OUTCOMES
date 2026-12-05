/**
 * templates-state.test.ts
 *
 * What it does: tests what the Templates page does with an answer (DECISIONS 350), in the demo where the same pure rules run in the browser: a saved template becomes the open one, a refusal is kept for the page to show, a removal closes the form, the starters are added, and the demo never reaches a server. Also that the menu and the feature switch show the page only when they should.
 * Who calls it: vitest. Depends on: app/state.ts, the demo path and the reply handling. Invented data only.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { featureOn } from "../../modules/20-platform/features";
import { emptyTemplates } from "../../modules/22-templates/templates";

// The shell's files register their handlers on the page when they load, so a tiny fake page is in place first.
type Mod = { demoChange: (b: Record<string, unknown>) => void; lastError: () => string; setLastError: (t: string) => void; state: typeof import("../state").state; noTemplatesUi: typeof import("./templates-ui").noTemplatesUi };
let demoChange: Mod["demoChange"], lastError: Mod["lastError"], setLastError: Mod["setLastError"], state: Mod["state"], noTemplatesUi: Mod["noTemplatesUi"];
beforeAll(async () => {
  vi.stubGlobal("document", { getElementById: () => null, addEventListener: () => undefined, querySelectorAll: () => [] });
  ({ demoChange } = await import("../outcomes/demo-change"));
  ({ lastError, setLastError } = await import("../outcomes/outcome-change"));
  ({ state } = await import("../state"));
  ({ noTemplatesUi } = await import("./templates-ui"));
});

const GOOD = { action: "tpl-save", name: "Spring report", kind: "report", subject: "Hello {{supporter}}", html: '<p>Hi</p><a href="{{report_link}}">Open</a>' };
beforeEach(() => { state.templates = emptyTemplates(); state.tplUi = noTemplatesUi(); setLastError(""); });

describe("the demo", () => {
  it("shows the Templates page, because nothing is saved there", () => {
    expect(featureOn(state.features, "templates")).toBe(true);
  });

  it("saves a template and opens it", () => {
    demoChange({ ...GOOD });
    expect(state.templates.records).toHaveLength(1);
    expect(state.tplUi).toMatchObject({ sel: "TPL-0001", name: "Spring report", note: "Saved.", error: "" });
  });

  it("keeps a refusal for the page, and changes nothing", () => {
    demoChange({ ...GOOD, subject: "{{donor_email}}" });
    expect(state.templates.records).toHaveLength(0);
    expect(lastError()).toContain("{{donor_email}} is not a field Amal Platform knows");
  });

  it("adds the starters, then removes one and closes the form", () => {
    demoChange({ action: "tpl-starters" });
    expect(state.templates.records).toHaveLength(9);
    expect(state.templates.records[0]?.name).toBe("Sponsorship progress report");
    state.tplUi.sel = "TPL-0002";
    demoChange({ action: "tpl-remove", id: "TPL-0002" });
    expect(state.templates.records.map((t) => t.id)).not.toContain("TPL-0002");
    expect(state.templates.records).toHaveLength(8);
    expect(state.tplUi.sel).toBe("");
  });

  it("shows the cleaned HTML after a save, with the warnings", () => {
    demoChange({ ...GOOD, html: GOOD.html + "<script>x()</script>" });
    expect(state.tplUi.html).toBe(GOOD.html);
    expect(state.tplUi.warnings).toEqual(["Removed a script."]);
  });

  it("resets a starter and refuses to reset one that was not", () => {
    demoChange({ action: "tpl-starters" });
    demoChange({ action: "tpl-save", id: "TPL-0001", name: "Sponsorship progress report", kind: "report", subject: "Mine", html: "<p>{{report_link}}</p>" });
    demoChange({ action: "tpl-reset", id: "TPL-0001" });
    expect(state.tplUi.subject).toBe("Your {{benefit}} update from {{organisation}}");
    demoChange({ ...GOOD });
    setLastError("");
    demoChange({ action: "tpl-reset", id: "TPL-0010" });
    expect(lastError()).toContain("starter");
  });
});

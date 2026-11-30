/**
 * dashboard-readonly.test.ts
 *
 * What it does: tests the Dashboard of a dashboard-only account (DECISIONS 379): no way into other pages and no editing button.
 * Who calls it: vitest. Depends on: dashboard-readonly.ts.
 */
import { describe, expect, it } from "vitest";
import { readOnlyDashboard } from "./dashboard-readonly";

describe("the dashboard for a dashboard-only account", () => {
  it("switches its links off and takes the editing buttons away", () => {
    const html = readOnlyDashboard('<p>Done. Click a stage to see the work behind it.</p><button type="button" class="dash-kpi dash-link" data-page="work-orders">Value</button><button type="button" data-action="ar-open" class="primary">Fix anomalies (2)</button>');
    expect(html).not.toContain("data-page");
    expect(html).not.toContain("Fix anomalies");
    expect(html).not.toContain("Click a stage");
    expect(html).toContain("disabled data-nolink>Value");
  });
});

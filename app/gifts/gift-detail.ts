/**
 * gift-detail.ts
 *
 * What it does: the window for one gift (DECISIONS 78): everything the list leaves out, the plan, the units, the dates, the payments and the notes. Returns an empty string when the gift is not in the data, so the caller closes the window.
 * Who calls it: app/windows/gift-window.ts and the tests (through gifts-page.ts).
 * Depends on: app/gifts/gift-payments.ts, gift-money.ts, gift-cells.ts and gift-allocation.ts.
 */

import { switchHtml } from "../shared/switch";
import { siteChip } from "../shared/site-chip";
import { sentPartsOf, type WorkOrder } from "../../modules/01c-crm-connector/work-orders";
import { shortDate } from "../shared/dates";
import { SYM } from "../shared/symbols";
import { countOfGift } from "../../modules/09-allocation/history";
import { giftRows } from "../../modules/04b-commitments/gifts";
import { creditLine, esc, workflowPicker, type View } from "../shared/pages";
import { money } from "./gift-money";
import { unitsVisual, paymentsTable } from "./gift-payments";
import { carried, heldByRep, heldText } from "./gift-data";
import { paidCell, paymentsHeading, valueCell } from "./gift-totals";
import { info } from "../shared/info";
import { INFINITY, giftIcon, SYMBOL } from "./gift-cells";
import { giftAllocationKey, stageFor, stagePill, allocationContext } from "./gift-allocation";
import { historyCount, timelineCard } from "../timeline/timeline-card";
import { giftBenefitHtml } from "./gift-benefit";
import { giftPlace, placeButton } from "./gift-place";
import { stageTracker } from "./stage-tracker";
import { windowTabs, winPanel, winTabOf, type WinTab } from "../shared/window-tabs";

// The window for one gift: everything the list leaves out (DECISIONS 78). Returns "" when the gift is not in the data, so the caller closes the window.
export function giftDetailHtml(v: View, giftKey: string, logOpen = false): string {
  const g = giftRows(v.workOrders, v.workOrders, new Set(v.review.map((r) => r.key))).find((r) => r.key === giftKey);
  if (!g) return "";
  const first = g.payments[0];
  const a = allocationContext(v)(g);
  const kindName = g.kind === "recurring" ? "Recurring gift" : g.kind === "unlinked" ? "Recurring payment the CRM did not link to a subscription" : g.kind === "excluded" ? "Excluded payment" : "One payment";
  const row = (label: string, value: string, wide = false) => value === "" ? "" : `<div class="f${wide ? " w" : ""}"><span>${label}</span><div>${value}</div></div>`;
  const progress = paidCell(g, INFINITY); // one total for the whole plan, with where the payments came from behind the info button (DECISIONS 484)
  // Rule (DECISIONS 184): Allocated to is the beneficiary or outcome. The partner it was assigned to has its own line, Assigned to.
  const allocation = a.state === "allocated" ? `${esc(a.who)}${a.ref ? ` <b>${esc(a.ref)}</b>` : ""}${a.allocRef || a.parts !== null ? `<div class="muted">${a.allocRef ? `Allocation ${esc(a.allocRef)}` : ""}${a.allocRef && a.parts !== null ? " \u00B7 " : ""}${a.parts !== null ? `${a.parts} part${a.parts === 1 ? "" : "s"}` : ""}</div>` : ""}` : a.state === "manual" ? `<span class="pill review">Allocate manually</span><div class="muted">${esc(a.why)}</div>` : a.state === "waiting" ? `<span class="pill review">Waiting for allocation</span>${a.why ? `<div class="muted">${esc(a.why)}</div>` : ""}` : a.why ? `<span class="muted">${esc(a.why)}</span>` : "";
  const status = [
    g.kind === "excluded" ? "" : g.unrouted ? `<span class="pill unrouted">Unrouted</span>` : `<span class="pill ready">Ready</span>`,
    g.inReview ? `<span class="pill review">Review</span>` : "",
    ...g.notes.map((n) => n.resolved ? `<span class="pill done" title="${esc(`Resolved. ${n.title ?? (g.checked ? "Checked by a person." : "")}`)}">\u2713 <s>${esc(n.text)}</s></span>` : `<span class="pill review">${esc(n.text)}</span>${info(esc(n.title ?? ""), n.text)}`),
  ].filter((x) => x !== "").join(" ");
  // The log of what was resolved and what a person changed manually opens in its own small window, so it does not take room here (DECISIONS 89).
  const logItems = [...g.adjustments.map((t) => `<li><span class="gi manual">${SYMBOL.ok}</span> ${esc(t)}</li>`), ...g.notes.filter((n) => n.resolved).map((n) => `<li><span class="gi good">${SYMBOL.ok}</span> <s>${esc(n.text)}</s> resolved${n.title ? `<div class="muted">${esc(n.title)}</div>` : ""}</li>`)];
  const logBtn = logItems.length ? `<button class="gi-open${g.adjustments.length ? " manual" : ""}" data-gift-log="open" title="${g.adjustments.length ? "Changed manually here, not in the CRM. See the log." : "See what was resolved."}" aria-label="Open the log">${SYMBOL.info}</button>` : "";
  const logWin = logOpen && logItems.length ? `<div class="pf-overlay log" data-gift-log="overlay"><div class="pf-box small" role="dialog" aria-label="Change log"><header role="none"><h2>Log</h2><button data-gift-log="close">Close</button></header><div class="pf-body compact">${g.adjustments.length ? `<p class="muted">Changed manually here. The CRM does not know about these.</p>` : ""}<ul class="loglist">${logItems.join("")}</ul></div></div></div>` : "";
  const link = g.kind !== "unlinked" ? "" : g.suggestions.length === 0 ? `<div class="muted">No commitment for the same supporter and item</div>` : g.suggestions.map((s) => `<div class="muted">Possibly subscription <b>${esc(s.subscriptionId)}</b> (${s.daysApart === null ? "legacy upload, date not comparable" : s.daysApart === 0 ? "same day" : `${Math.abs(s.daysApart)} day${Math.abs(s.daysApart) === 1 ? "" : "s"} ${s.daysApart < 0 ? "before its first instalment" : "after its first instalment"}`})</div>`).join("");
  // The suggestion for a payment that differs from the usual (DECISIONS 118): one plain question with the two things it can be.
  const catchUp = g.catchUps.map((x) => {
    const when = shortDate((g.payments.find((w) => w.key === x.key)?.paidDate ?? "").slice(0, 10));
    return `<div class="suggest-box"><b>${money(x.value)} on ${esc(when)}, when the usual is ${money(x.usual)}. What is it?</b>
      <div class="muted">If it is months paid together it fills ${x.fills.map(esc).join(", ")}.</div>
      <div class="actions"><button class="primary" data-covers-set="${esc(x.key)}" data-n="${x.covers}">${x.covers} months paid together</button><button data-increase="${esc(x.key)}" data-n="${x.covers}">${x.covers} parts a month</button></div></div>`;
  }).join("");
  // A gift for manual allocation (DECISIONS 113): the reason, and a way to set its parts. A person's own mark can be taken back.
  // The choice applies to every real payment of the gift, since each one carries the mark (DECISIONS 114).
  const firstReal = g.payments.find((w) => w.legacyUpload !== true);
  const realKeys = g.payments.filter((w) => w.legacyUpload !== true).map((w) => w.key).join(" ");
  const manualBox = g.manual !== "" && firstReal
    ? `<div class="suggest-box"><b>Allocate manually.</b> ${esc(g.manual)}. Choose how many units each payment is under <b>Units</b> below and press Save, then allocate it in Allocation. Or leave it out of project management by excluding its payments.${firstReal.partsByPerson ? `<div class="actions"><button data-manual-set="${esc(firstReal.key)}" data-keys="${esc(realKeys)}" data-on="0">Back to automatic</button></div>` : ""}</div>`
    : "";
  // Rule (DECISIONS 355): a kept donor email is shown only masked, and only to staff who may change settings (the server gives the masks to nobody else).
  const donorEmailRow = (view: View, donorId: string): string => { const m = (view.outbox?.records ?? []).map((i) => i as { donorId: string; emailMask?: string }).find((i) => i.donorId === donorId && i.emailMask)?.emailMask; return m ? row("Donor email", `${esc(m)} <span class="muted">kept, shown masked</span>`) : ""; };
  // Parts (DECISIONS 116): a standing control, always there. Choose, then Save. Reset takes a person's choice back.
  const fixed = g.payments.some((w) => w.legacyUpload !== true && w.partsFixed !== undefined);
  const partOptions = [...new Set([1, 2, 3, 4, 5, 6, g.parts])].sort((x, y) => x - y);
  const partsControl = firstReal && g.kind !== "excluded"
    ? `<select id="gp-select" aria-label="Units of each payment">${partOptions.map((n) => `<option value="${n}"${n === g.parts ? " selected" : ""}>${n} unit${n === 1 ? "" : "s"}</option>`).join("")}</select>
        <button class="iconact ok" data-parts-save="1" data-keys="${esc(realKeys)}" title="Save the units" aria-label="Save the units"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>${fixed ? `<button class="iconact" data-parts-set="${esc(firstReal.key)}" data-keys="${esc(realKeys)}" data-n="0" title="Reset: go back to what the price or the CRM says" aria-label="Reset the parts"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/></svg></button>` : ""}`
    : "";
  // Rule (DECISIONS 86, 485): a gift that needs a look says why, and what to do, at the top of its window, with the way to say it has been checked.
  const openNotes = g.notes.filter((n) => !n.resolved);
  const lookBox = g.needsLook && openNotes.length && firstReal ? `<div class="suggest-box gw-look"><b>Needs a look: ${openNotes.length === 1 ? "one thing" : `${openNotes.length} things`} to check</b>
      <ul class="gw-looklist">${openNotes.map((n) => `<li><b>${esc(n.text)}.</b> ${esc(n.title ?? "")}</li>`).join("")}</ul>
      <div class="actions"><button data-looked="${esc(firstReal.key)}" data-text="${esc(g.lookSignature)}">I have checked, it is right</button><span class="muted">It stays marked as checked until something new turns up.</span></div></div>` : "";
  const markManual = g.manual === "" && firstReal && g.kind !== "excluded" ? `<button data-manual-set="${esc(firstReal.key)}" data-keys="${esc(realKeys)}" data-on="1" title="Take this gift out of automatic allocation. It shows the hand symbol and goes to the Manual tab, and a person allocates it. Press Back to automatic to undo.">Allocate manually</button>` : "";
  const partFix = g.partFixes.map((x) => `<div class="suggest-box"><b>The quantity looks wrong.</b> ${esc(x.reason)} unit${x.parts === 1 ? "" : "s"}.
      <div class="actions"><button class="primary" data-parts-set="${esc(x.key)}" data-n="${x.parts}">Yes, count it as ${x.parts} unit${x.parts === 1 ? "" : "s"}</button><button data-parts-set="${esc(x.key)}" data-n="${x.sent}">No, ${x.sent} is right</button></div></div>`).join("");
  // Rule (DECISIONS 354): the gift has two tabs, Details and History. A gift with nothing to follow (an excluded payment) has only Details. The History is asked for from the server when its tab is first shown.
  const histKey = giftAllocationKey(g);
  const tabList: WinTab[] = [{ id: "details", label: "Details" }, ...(histKey !== "" ? [{ id: "history", label: "History", count: historyCount(v, "gift", histKey) }] : [])];
  const tab = winTabOf(v.winTabs?.["gift"], giftKey, tabList);
  const tabs = tabList.length > 1 ? windowTabs("gift", giftKey, tabList, tab, "Sections of this gift") : "";
  const historyPanel = histKey !== "" ? `<div class="pf-body compact gw" ${winPanel("gift", "history", tab)}>${timelineCard(v, "gift", histKey)}</div>` : "";
  return `<div class="pf-overlay" data-gift-close="overlay"><div class="pf-box" role="dialog" aria-modal="true" aria-label="Gift details">
    <header role="none" class="gw-head"><div><h2>${esc(g.supporterName)} <span class="muted">${esc(g.supporterId)}</span></h2><div class="gw-sub">${giftIcon(v, g)} ${esc(g.itemName)}${g.parts > 1 ? ` <span class="muted">\u00D7${g.parts}</span>` : ""} <span class="muted">${esc(kindName)}</span></div></div><span class="gw-acts">${(() => { const pk = giftAllocationKey(g); if (pk === "" || g.kind === "excluded") return ""; const on = (v.priorityGifts ?? []).includes(pk); return switchHtml({ label: "Priority", on, attrs: `data-gift-priority="${esc(pk)}"`, hint: "On: this gift is assigned and allocated before the others" }); })()}<button data-gift-close="x" aria-label="Close">Close</button></span></header>
    ${tabs}
    <div class="pf-body compact gw" ${winPanel("gift", "details", tab)}>${stageTracker(stageFor(v, g, a))}${giftBenefitHtml(v.workOrders, firstReal?.key ?? "")}${lookBox}${manualBox}${catchUp}${partFix}
      <div class="fgrid gw-hero">
        ${row("Value (reference)", valueCell(g))}
        ${row("Paid", progress)}
        ${row("Dates", `${esc(shortDate(g.firstPaid))}${g.lastPaid && g.lastPaid !== g.firstPaid ? ` \u2192 ${esc(shortDate(g.lastPaid))}` : ""}${g.nextDue ? `<div class="muted">next due ${esc(shortDate(g.nextDue))}</div>` : ""}`)}
        ${row("Plan status", g.planStatus ? `<span class="pill ${g.planStatus === "active" ? "ready" : "review"}">${esc(g.planStatus)}</span>` : "")}
      </div>
      ${g.kind === "recurring" ? `<section class="gw-card gw-units"><h3>Units</h3><div class="fgrid one">${row("Units", unitsVisual(g, v), true)}</div></section>` : ""}
      <div class="gw-cols">
        <div class="gw-col">
        <section class="gw-card"><h3>Delivery</h3><div class="fgrid two">
        ${row("Stage", `${stagePill(stageFor(v, g, a))}${stageFor(v, g, a).note ? `<div class="muted">${esc(stageFor(v, g, a).note)}</div>` : ""}${placeButton(giftPlace(v, g, a))}`)}
        ${row("Assigned to", a.partner ? `${esc(a.partner)}${a.batch !== undefined ? ` <span class="muted">Batch ${a.batch}</span>` : ""}` : `<span class="muted">Not assigned to a partner yet</span>`)}
        ${row("Allocated to", allocation)}
        ${(() => { const hk = giftAllocationKey(g); const hn = hk === "" ? 0 : countOfGift(v.allocations?.records ?? [], hk); return hn > 0 ? row("Allocation history", `<button type="button" class="linkish" data-hist="gift" data-id="${esc(hk)}">View history (${hn})</button>`) : ""; })()}
        </div></section>
        <section class="gw-card"><h3>Donor and status</h3><div class="fgrid two">
        ${row("Donor", `${esc(g.supporterName)} <span class="muted">${esc(g.supporterId)}</span>${first && first.group ? ` <span class="muted">· ${esc(first.group)}</span>` : ""}`)}
        ${donorEmailRow(v, g.supporterId)}
        ${row("Status", `${status} ${logBtn}${markManual ? `<div class="statusact">${markManual}</div>` : ""}`)}
        ${first ? row("Credit", creditLine(first), true) : ""}
        ${row("Could belong to", link, true)}
        </div></section>
        </div>
        <div class="gw-col">
        <section class="gw-card"><h3>The gift</h3><div class="fgrid two">
        ${row("Workflow", `${g.unrouted && first ? `${workflowPicker(v, first.itemId)}<div class="muted">This applies to every gift of this item. For this gift only, use Benefit for this gift above.</div>` : `<span class="muted">${esc((v.frameworks ?? []).find((f) => f.id === g.frameworkId)?.name ?? "")}${first && first.bundleQty && first.bundleQty > 1 && g.kind !== "recurring" ? ` \u00B7 bundle of ${first.bundleQty}${first.quantity > 1 ? ` x ${first.quantity}` : ""}` : ""}</span>`}`)}
        ${row("Recurring ID", g.kind === "recurring" ? `<b>${esc(g.key)}</b>` : "")}
        ${row("Project chosen", esc(g.projectName))}
        ${row("Site", first?.site ? `${siteChip(first.site, first.currency)} <span class="muted">${esc(first.currency ?? "")}</span>` : "")}
        ${row("Old site", carried(g) ? `<span class="gi warn" aria-hidden="true">${SYM.legacy}</span> Carried over from the old website${info("Check that the item and project the migration chose are right, and exclude the gift if they are not.", "a gift carried over")}` : "")}
        ${row("Special request", g.payments.some((w) => w.byHand === true) ? `<span class="pill review">By hand</span>${info("Staff marked this gift in the CRM as needing a feedback report, although its item does not ask for one. Choose its benefit with Benefit for this gift.", "a special request")}` : "")}
        ${row("Money", heldByRep(g) ? `<span class="gi rec" aria-hidden="true">${SYM.heldByRep}</span> Held by ${esc(g.payments.find((w) => w.heldByRep === true)?.repName || "a rep")}${info(esc(heldText(g)), "money held by a rep")}` : "")}
        ${row("Rep", !heldByRep(g) && first?.repName ? esc(first.repName) : "")}
        ${row("Cause", esc(first?.cause ?? ""))}
        ${row("Tribute", esc(first?.tribute ?? ""))}
        ${row("Parts per instalment", partsControl ? `<span class="partsrow">${partsControl}</span>${fixed ? `<div class="muted">Set manually. The CRM says ${esc(String(g.payments.find((w) => w.legacyUpload !== true) ? sentPartsOf(g.payments.find((w) => w.legacyUpload !== true) as WorkOrder) : g.parts))}.</div>` : ""}` : "")}
        </div></section>
        </div>
      </div>
      <section>${paymentsHeading(g)}${paymentsTable(g, v)}</section>
    </div>
    ${historyPanel}</div>${logWin}</div>`;
}

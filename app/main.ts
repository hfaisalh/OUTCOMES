/**
 * main.ts
 *
 * What it does: the entry of the OUTCOMES shell. It wires the pieces together in one fixed order and does nothing else: the pages and windows are drawn by app/draw/ and app/windows/, the clicks and fields are handled by app/events/, loading and signing in are in app/session/, and one change to the outcomes goes through app/outcomes/. The work-order rules are in modules/01c-crm-connector, the menu rules in menu.ts.
 * Who calls it: index.html (the browser) and the flow tests, which import it to start the shell.
 * Depends on: every file named above, and app/state.ts for the one shared state.
 *
 * Rule: document listeners run in the order they were added, so the install calls below keep the order the shell has always had (DECISIONS 298 for the shell object the feature files use).
 * Demo mode: the CRM sign-in is imitated by a role picker in the top bar, so you can see how the menu follows a CRM role (DECISIONS 32). Nothing is saved and no real login happens.
 */

// --- Imports ---
import { NO_CRITERIA } from "../modules/01c-crm-connector/filter";
import { installHouseholdPicker } from "./beneficiaries/household-picker";
import { installGiftActions } from "./gifts/gift-actions";
import { installListEvents } from "./shared/list-events";
import { initPlacePicker } from "./shared/place-picker";
import { searchPlaces } from "./shared/api";
import { initStepOrder } from "./setup/rules-steps";
import { state } from "./state";
import { shell } from "./shell";
import { outcomeChange, lastError } from "./outcomes/outcome-change";
import { afterConfig, changed, deriveDemoParts, reloadLive, setupNow } from "./session/live";
import { view } from "./session/view";
import { redrawLists } from "./session/lists";
import { installLoadGuard } from "./session/load-files";
import { boot } from "./session/boot";
import { draw } from "./draw/draw";
import { installGiftWindow } from "./windows/gift-window";
import { installOutcomeWindow } from "./windows/outcome-window-events";
import { installInfo } from "./shared/info";
import { installListHeight } from "./shared/list-height";
import { installColResize } from "./shared/col-resize";
import { installDensity } from "./shared/person-prefs";
import { installCurrencyFields } from "./shared/currency-field";
import { installPartnerWindowEvents } from "./windows/partner-window-events";
import { installProjectWindowEvents } from "./windows/project-window";
import { installProposalsEvents } from "./proposals/proposals-events";
import { installFunderEvents } from "./funder/funder-events";
import { setPeopleRedraw } from "./portal/partner-people-session";
import { installClusterEvents } from "./windows/cluster-events";
import { installDiaryEvents } from "./windows/project-diary-events";
import { installSourceEvents } from "./source-orders/source-events";
import { installDistributionEvents } from "./windows/project-distribution-events";
import { installReportEvents } from "./windows/project-report-events";
import { installProjectFileEvents } from "./windows/project-file-events";
import { installPhotoEvents } from "./account/photo-events";
import { installQuickFind } from "./quick-find/quick-find-events";
import { installTrouble } from "./shared/trouble";
import { installHistoryWindow } from "./windows/history-window";
import { installPageClicks } from "./events/page-clicks";
import { installFilterEvents } from "./events/filter-events";
import { installChangeEvents } from "./events/change-events";
import { installDragEvents } from "./events/drag-events";
import { installMappingEvents } from "./events/mapping-events";
import { installAssignEvents, installAllocateEvents } from "./events/assign-allocate-events";
import { installAgreementEvents, installReleaseEvents, installSampleEvents } from "./events/button-events";
import "./shared/list-controls";
import "./setup/workflow-events";
import "./dashboard/scatter-open";
import "./gifts/gift-place-events";
import "./governance/governance-events";
import "./setup/doc-store-events";
import "./dashboard/flow-open";
import "./session/keep-alive";
import "./super/super-events";
import "./super/funder-org-events";
import "./beneficiaries/beneficiary-data-events";
import "./beneficiaries/removed-events";
import "./testing/testing-events";
import "./home/home-events";
import "./setup/profile-events";
import "./setup/benefits-events";
import "./timeline/timeline-events";
import { installGiftBenefitEvents } from "./events/gift-benefit-events";
import { installSalesforceEvents } from "./events/salesforce-events";
import { installCrmConnectionEvents } from "./events/crm-connection-events";
import { installBackupsEvents } from "./events/backups-events";
import { installDonorEvents } from "./events/donor-events";
import { installAttentionEvents } from "./events/attention-events";
import { installDashboardEvents } from "./events/dashboard-events";
import "./portal/partner-history-load";
import { installDialogFocus } from "./shared/dialog-focus";
import { installProjectFormEvents } from "./windows/project-form-events";

// --- Set-up that needs the shell's calls ---
initStepOrder(() => state.allocationSteps, (steps) => void outcomeChange({ action: "alloc-steps", steps }));
initPlacePicker(searchPlaces);

// --- Listeners, in the order they have always run ---
// The changes a person makes to a gift's work order (app/gifts/gift-actions.ts).
const { applyExclusion } = installGiftActions({ state, draw, reloadLive, deriveDemoParts });
installDialogFocus();
installGiftWindow();
installOutcomeWindow();
installInfo();
installListHeight();
installColResize(() => state.page);
installDensity(draw);
installCurrencyFields();
installPageClicks({ applyExclusion });
installLoadGuard();
installFilterEvents();
installChangeEvents();

// --- The first draw and the session check ---
boot();

// --- The windows and the page buttons ---
installDragEvents();
installPartnerWindowEvents();
installProjectWindowEvents();
installProjectFormEvents();
installProposalsEvents();
installFunderEvents();
setPeopleRedraw(draw); // the partner's people card draws the screen again after each answer (DECISIONS 421)
installMappingEvents();
installClusterEvents();
installDiaryEvents();
installSourceEvents();
installDistributionEvents();
installReportEvents();
installProjectFileEvents();
installPhotoEvents();
installQuickFind();
installTrouble();
installAssignEvents();
installHistoryWindow();
installAllocateEvents();
installGiftBenefitEvents();
installSalesforceEvents();
installCrmConnectionEvents();
installBackupsEvents();
installDonorEvents();
installAttentionEvents();
installDashboardEvents();
installAgreementEvents();
installReleaseEvents();
installSampleEvents();
installListEvents({ state, draw, outcomeChange }); // sort, filter, columns, tiles, the drop-down panel, and the buttons of Confirmation and Progress (app/shared/list-events.ts)
installHouseholdPicker(); // the household member picker in the beneficiary window (app/beneficiaries/household-picker.ts)

// The calls the feature files use (DECISIONS 298), filled in once everything above exists.
Object.assign(shell, { openGifts: (label: string, keys: string[]) => { state.criteria = { ...NO_CRITERIA }; state.giftColFilters = {}; state.giftFiltOpen = ""; state.filter = "all"; state.giftKeys = { label, keys }; state.page = "work-orders"; draw(); }, draw, redrawLists, outcomeChange, view, lastError, afterConfig, changed, setupNow });

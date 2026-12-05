/**
 * proposals-ui.ts
 *
 * What it does: the screen state of Proposals (DECISIONS 414): which window is open (a proposal, the funders, or a new proposal), its tab, the funder being looked at, and the last error to show inside the window.
 * Who calls it: the Proposals page, the windows and proposals-events.ts. Depends on: nothing.
 * Data flow: the events change it; the windows read it when drawn. It lives only in the browser and is never saved.
 */

export type ProposalTab = "overview" | "items" | "partners" | "payments" | "progress" | "log";
export interface ProposalsUi {
  page: "proposals" | "funders" | "source-orders" | "sources"; // the tab of the page (DECISIONS 421; the two Source tabs, DECISIONS 531)
  open: "" | "proposal" | "funder" | "new"; // the window open, "" for none; a funder's profile with funderId "" is a new funder
  id: string; // the proposal open
  tab: ProposalTab;
  funderId: string; // the funder whose profile is open
  error: string; // shown inside the open window, under its form
}

export const proposalsUi: ProposalsUi = { page: "proposals", open: "", id: "", tab: "overview", funderId: "", error: "" };

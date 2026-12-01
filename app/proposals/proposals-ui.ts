/**
 * proposals-ui.ts
 *
 * What it does: the screen state of Proposals (DECISIONS 414): which window is open (a proposal, the funders, or a new proposal), its tab, the funder being looked at, and the last error to show inside the window.
 * Who calls it: the Proposals page, the windows and proposals-events.ts. Depends on: nothing.
 * Data flow: the events change it; the windows read it when drawn. It lives only in the browser and is never saved.
 */

export type ProposalTab = "overview" | "items" | "partners" | "payments" | "progress" | "log";
export interface ProposalsUi {
  open: "" | "proposal" | "funders" | "new"; // the window open, "" for none
  id: string; // the proposal open
  tab: ProposalTab;
  funderId: string; // the funder whose catalogue is shown in the funders window
  error: string; // shown inside the open window, under its form
}

export const proposalsUi: ProposalsUi = { open: "", id: "", tab: "overview", funderId: "", error: "" };

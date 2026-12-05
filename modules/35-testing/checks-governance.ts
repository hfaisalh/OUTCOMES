/**
 * checks-governance.ts
 *
 * What it does: the checks of Governance for the testing checklist (DECISIONS 510, 515): the standing profile and its assessment, the protocol, a board mandate from draft to signature, a call for proposal, and the due diligence library.
 * Who calls it: all-checks.ts, which puts this group after the work and before what can only be tried on Stage. Depends on: the Check and Group types (checks.ts). Pure data.
 * Rule: each check is written for the sample that Load sample setup brings, so it can be done without typing a whole profile.
 */

import type { Group } from "./checks.js";

const D = "05/12/26";

export const GOVERNANCE_GROUPS: Group[] = [
  { id: "governance", name: "16. Governance", about: "What is settled before funding or being funded. In the side menu, Governance. If the Profile tab is empty, press Load sample records to try: the checks below are written for that sample.", checks: [
    { id: "gov-1", title: "The standing profile", steps: "Governance, Profile. Look at the five tiles, then go through the tabs.", see: "Standing reads Current with a date a year on. Documents read 14 of 14 and policies 18 of 18. Each tab is a section of one form. Fields that are not public carry an after MoU mark.", rev: 1, since: D },
    { id: "gov-1b", title: "The two packs", steps: "On Profile open the tab Packs to send. Read the Public pack, then open the Full pack.", see: "The Public pack has names and positions of trustees but no date of birth, nationality, funders or bank. The Full pack has them. Neither has an identity document or an account number.", needs: "gov-1", since: D },
    { id: "gov-2", title: "A change takes the confirmation away", steps: "Change the website and press Save. Then press Confirm as current.", see: "After Save, Standing reads Not confirmed. After Confirm it reads Current again, with your name.", needs: "gov-1", since: D },
    { id: "gov-3", title: "Nothing typed is lost", steps: "Type in a field and do not save. Open the Assessment tab and press an answer.", see: "The answer is saved at once. Back on the first tab your typing is still there, with a Not saved yet pill.", needs: "gov-1", since: D },
    { id: "gov-4", title: "The assessment scores the right way round", steps: "On Assessment, change a few answers to No, then back to Yes.", see: "The score falls with a No and rises with a Yes. A weak gate is listed under What to improve, by urgency. All Yes is 100, Tier 1.", needs: "gov-1", since: D },
    { id: "gov-5", title: "The protocol", steps: "Governance, Protocol. Read As it reads now. Try a band that asks for more signatures than there are signatories, and Save.", see: "It reads who may sign and how many signatures each amount needs. The impossible band is refused in words. You are listed as a signatory, added by the sample.", since: D },
    { id: "gov-6", title: "Sign a mandate", steps: "Governance, Mandates. Open the one Waiting for signatures, open Signatures, press Sign and confirm.", see: "It showed 1 of 2. After your signature it is Approved. Signing twice is refused.", needs: "gov-5", since: D },
    { id: "gov-7", title: "A new mandate is checked before it is sent", steps: "Press New mandate, type only a title, Save, then open Ready to send? and press Send for signature.", see: "It lists what is still needed and is not sent. An alignment check answered No also stops it.", since: D },
    { id: "gov-8", title: "A sent mandate is frozen", steps: "Open an approved or waiting mandate and look at its sections.", see: "The fields are shown as text. Take back to draft clears the signatures, and is refused once a call was made from it.", needs: "gov-6", since: D },
    { id: "gov-9", title: "A call for proposal, called in from the mandate", steps: "Governance, Calls for proposal. Open the draft call. Go through the tabs, then Preview.", see: "The brief, benefits, ceiling, shares, dates, payment terms, reports and who to send to are already filled from the mandate and your profile. Preview shows the call as a document, with what is still needed above it.", since: D },
    { id: "gov-10", title: "A call cannot ask for more than its mandate", steps: "In the draft call set the ceiling above 50,000 and Save. Open Preview.", see: "It says the ceiling is above what the mandate approved, and it cannot be issued until that is put right.", needs: "gov-9", since: D },
    { id: "gov-11", title: "Issue a call", steps: "Fill the summary, who it is for, and the two dates still needed. Save, then Issue the call and confirm.", see: "It is Issued and shown as text. It can be closed, not changed or removed.", needs: "gov-9", since: D },
    { id: "gov-12", title: "The due diligence library", steps: "Governance, Due diligence. Read the tiles and the list. Open the file that is Current.", see: "Every partner and funder is listed, most with No file. The Current one has four tabs: Received, Screening and bank, Assessment, Decision, and says who approved it and until when.", since: D },
    { id: "gov-13", title: "A decision needs the checks", steps: "Press Open a file on a partner with No file. On Decision press Approve.", see: "It is refused: the assessment must be answered first. Approving also needs the screening result and the bank check.", needs: "gov-12", since: D },
    { id: "gov-14", title: "A change takes the decision away", steps: "In the Current file change the screening result to Possible match, open, and Save. Then try Approve.", see: "The decision is gone and the file reads In review. With an open match it can only be declined.", needs: "gov-12", since: D },
    { id: "gov-15", title: "Switching Governance off", steps: "Settings, Organisation: switch Governance off, look at the menu, then switch it on again. On Users, Roles, look for the Governance area.", see: "The menu entry goes and comes back, with everything as it was. A role holds None for Governance until you give it a level.", since: D },
  ] },
];

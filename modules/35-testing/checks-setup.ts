/**
 * checks-setup.ts
 *
 * What it does: the first half of the testing checklist (DECISIONS 510): getting a sandbox ready, then the set-up and the records the work depends on (Organisation, Data, Gifts, Proposals, Projects and partners, Beneficiaries).
 * Who calls it: all-checks.ts, which joins it with checks-work.ts. Depends on: the shapes in checks.ts. Words only, no rules.
 *
 * Rule: when a piece of work changes what a check tests, change its words or raise its `rev` in the same commit, and set `since` to the day. Its mark then clears and it asks to be checked again.
 * Rule: an id is never changed or reused. A check that is no longer true is deleted.
 */

import type { Group } from "./checks.js";

const D = "04/12/26";

export const SETUP_GROUPS: Group[] = [
  { id: "start", name: "1. Before you start", about: "Get a sandbox with invented data. Everything after this depends on it.", checks: [
    { id: "start-1", title: "You are in a sandbox", steps: "Look at the top bar.", see: "A red label says SANDBOX and that the data is invented. If it says anything else, stop: use a sandbox." },
    { id: "start-2", title: "Load the sample setup", steps: "Settings (the gear), Organisation. Press Load sample setup. Skip this in a test world: it is already loaded.", see: "A message lists the sample partners, projects and beneficiaries, 3 sample funders and 4 proposals, and 4 funder payments waiting. Gifts now has rows.", rev: 1, since: D },
    { id: "start-3", title: "Load the sample scenario", steps: "On Organisation press Load sample scenario. Skip this in a test world.", see: "Gifts are taken through assignment, the partners' answers, allocation and progress, so every later page has something on it.", needs: "start-2" },
  ] },
  { id: "org", name: "2. Organisation", about: "Who the organisation is. The profile comes first: other pages use its name and currency.", checks: [
    { id: "org-1", title: "Profile saves and says what is missing", steps: "Organisation, Profile. Clear the country and press Save profile. Then fill the name, country and main currency and save.", see: "First it says what is still needed. Then the pill reads Complete and the name shows under the logo." },
    { id: "org-tabs", title: "Organisation is in tabs", steps: "Settings, Organisation. Go through the tabs. Type in a Profile field, look at another tab, and come back.", see: "Profile, Features, Document store, Reps, Backups, Sample data and Technical, one at a time, with no long scroll. What you typed is still there. After a save the same tab stays open.", since: "05/12/26" },
    { id: "org-store", title: "The Document store card", steps: "Settings, Organisation, the Document store tab. Paste any shared drive address and Save. Type DATABASE_URL as the name of the host setting and Save. Press Test the connection.", see: "The address is cut down to its ID. The odd name is refused: it must start with DOC_STORE. In a sandbox the test says the key is not on the host, in words. The key itself is never asked for or shown.", since: "05/12/26" },
    { id: "org-2", title: "CRM sites this organisation takes", steps: "In the Profile type gb, us in CRM sites this organisation takes and save. Then type UK and save.", see: "It is saved as GB, US, then as GB (UK is read as GB). The hint lists the sites in your gifts now. Clear it again before going on.", since: D },
    { id: "org-3", title: "Reps card", steps: "Organisation, the Reps card under the Profile.", see: "Two reps: Sample Rep A and Sample Rep B (call centre), each with a CRM contact ID and a count of gifts. Trusted is chosen. Caution is shown but cannot be chosen.", needs: "start-2", since: D },
    { id: "org-4", title: "Feature switches", steps: "Organisation, the features. Switch Proposals off, look at the side menu, switch it on again.", see: "Proposals leaves the menu and comes back. Nothing is lost." },
    { id: "org-5", title: "Remove and reload the sample", steps: "Only if you want a fresh set: press Remove sample data, confirm, then Load sample setup and Load sample scenario again.", see: "Everything sample goes, the sample gifts included, and comes back fresh. Marks on this checklist stay." },
  ] },
  { id: "data", name: "3. Data", about: "How gifts come in. A sandbox takes no real feed, so this is only what can be seen.", checks: [
    { id: "data-1", title: "The audit of the sample read", steps: "The Data menu, Audit.", see: "One import named Sample data, with how many lines were read and what was made of them." },
    { id: "data-2", title: "CRM connection card", steps: "Data, CRM connection.", see: "The card to type a CRM address and keys. Do not type real keys in a sandbox." },
  ] },
  { id: "gifts", name: "4. Gifts", about: "Every gift that needs feedback. The other pages work on these.", checks: [
    { id: "gifts-1", title: "The list and a gift's window", steps: "Gifts. Click a recurring gift, then a one-off gift.", see: "Each opens with its payments, benefit, project, cause and where it stands. A recurring gift shows its payments under it." },
    { id: "gifts-2", title: "Held by a rep", steps: "In Gifts find a row with the hand symbol and open it.", see: "A Money line says Held by Sample Rep A. The gift is still worked on as received.", needs: "start-2" },
    { id: "gifts-3", title: "A gift brought in by a rep, not held", steps: "Open one of the first few one-off gifts that has no hand symbol.", see: "Three sample gifts show a Rep line: Sample Rep B (call centre). Most gifts show no rep, which is normal.", needs: "start-2", since: D },
    { id: "gifts-4", title: "Funder payments waiting", steps: "Look at the top of Gifts. Open the first line, then close it.", see: "A list of 4 payments, one line each: Suggested: SAMPLE-P1, Choose a proposal, Suggested: SAMPLE-P3 and No proposal yet. A line opens a window with the payment, the reason for the suggestion and the button to count it. The one with no proposal has no button, only a way to Proposals.", needs: "start-2", rev: 1, since: D },
    { id: "gifts-go", title: "The Stage goes to the work", steps: "On Gifts, press the Stage of a gift that says WO created, then go back and press one that says Assigned, then one that says Allocated or Completed.", see: "WO created goes to Assignment. Assigned opens its batch on Confirmation (or Allocate once the partner has confirmed). Allocated opens the gift's Progress window, and a reported gift opens on its donor report where it has one.", needs: "start-2", since: D },
    { id: "gifts-5", title: "Filters, columns and tabs", steps: "Use a tab, a column filter and the Columns button, then clear them.", see: "The list narrows and comes back. The count on each tab matches the rows." },
    { id: "gifts-6", title: "Needs attention", steps: "Settings (the gear), Needs attention.", see: "One list of what needs a person, each line opening the place to deal with it." },
  ] },
  { id: "proposals", name: "5. Proposals and funders", about: "A funder agrees a proposal, pays, and its payment releases work into Gifts.", checks: [
    { id: "prop-1", title: "Funders and their price lists", steps: "Proposals, the Funders tab. Open Sample Supporter Foundation.", see: "Tabs Details, Price list, Proposals and People. Details has a CRM price list ID (SAMPLE-LIST-1). The price list has four items with the funder's own prices.", needs: "start-2", rev: 1, since: D },
    { id: "prop-2", title: "One price list belongs to one funder", steps: "Open Sample Supporter Trust Canada, type SAMPLE-LIST-1 in CRM price list ID and save.", see: "Refused: another funder already has that CRM price list.", needs: "prop-1", since: D },
    { id: "prop-3", title: "Count a funder payment on its proposal", steps: "Proposals, the list Funder payments waiting. Open the 1,470 payment: the proposal SAMPLE-P1 is already chosen. Press Count as its payment.", see: "The window closes, the payment leaves the list and is on SAMPLE-P1, Payments tab, against Second payment. It cannot be counted twice.", needs: "gifts-4", rev: 1, since: D },
    { id: "prop-3b", title: "A payment with no term waiting shows a breakdown", steps: "Open the CA$2,600 payment in Funder payments waiting.", see: "It says SAMPLE-P3 has no payment term waiting, and suggests what the money could pay for on its lines. Nothing is released until a term is added.", needs: "gifts-4", since: D },
    { id: "prop-4", title: "A payment that fits no term: choose the proposal", steps: "On the 500 payment choose a proposal yourself and press Count as its payment.", see: "It is counted on the proposal you chose. The message says if no payment term was waiting.", needs: "gifts-4", since: D },
    { id: "prop-5", title: "A payment before its payment term: the breakdown", steps: "Count the CA$2,600 payment on SAMPLE-P3. Open SAMPLE-P3, Payments.", see: "A note says the money is waiting for a payment term and what it could cover at the proposal's prices, in whole units, with what is left over. Add a payment term is open and filled in with those quantities.", needs: "gifts-4", since: D },
    { id: "prop-6", title: "No proposal for this funder yet", steps: "Look at the US$1,000 payment of Sample Supporter Relief Fund.", see: "It says No proposal for this funder yet and has no button. Make a proposal for that funder and look again: it can now be counted.", needs: "gifts-4", since: D },
    { id: "prop-7", title: "A proposal from start to release", steps: "New proposal for a funder. Add a line from its price list, add a payment term, send it, record the funder's approval, then record a payment.", see: "Each step says what happens next. The payment releases work orders, which appear in Gifts with the funder as the supporter." },
    { id: "prop-8", title: "Removing asks first", steps: "On a draft proposal press Take out on a payment term, and Remove on a price list item. Press Cancel, then do it again and confirm.", see: "Each asks Remove ...? This cannot be undone. Cancel removes nothing.", since: D },
    { id: "prop-9", title: "Give a funder its own organisation", steps: "Open a funder, Details, Give this funder its own organisation. Fill the name, a first administrator and a temporary password of 12 characters or more.", see: "The funder shows Own organisation with its name. A new sandbox exists that has you as its one partner.", since: D },
  ] },
  { id: "projects", name: "6. Projects and partners", about: "Where the work is done and who does it. Assignment needs partners that are active and approved.", checks: [
    { id: "proj-1", title: "A project and its clusters", steps: "Projects. Open a sample project and look at its clusters.", see: "The clusters with their places and the beneficiaries enrolled in them." },
    { id: "proj-2", title: "Removing a cluster asks first", steps: "On a cluster with nobody in it press the cross. Cancel, then confirm.", see: "It asks first. A cluster that still holds people or outcomes is refused, with the reason.", since: D },
    { id: "part-1", title: "A partner's profile", steps: "Partners. Open a sample partner.", see: "Its details, what it delivers, its people, and how its work stands on the list row." },
    { id: "part-2", title: "Super partner switch", steps: "In a test world: Partners, the partner marked as a super partner.", see: "Its switch is on and green, and it has its own organisation." },
  ] },
  { id: "ben", name: "7. Beneficiaries", about: "The people and households who receive. Allocation needs enrolled beneficiaries.", checks: [
    { id: "ben-1", title: "Add a person, and the duplicate check", steps: "Beneficiaries, New person. Save one with a name, date of birth and ID number. Try to add the same person again.", see: "The first is saved with an ID. The second is refused, or asked about as a possible match." },
    { id: "ben-2", title: "Active is a switch at the top", steps: "Open a beneficiary. Flick the Active switch off and press Save. Open it again.", see: "The switch is in the heading beside the ID. It is applied only on Save, and the list shows Inactive.", since: D },
    { id: "ben-3", title: "Download their data", steps: "Open a beneficiary, open Download their data, or erase for good, and press Download their data.", see: "A file named with the ID is saved, and a line says Downloaded.", since: D },
    { id: "ben-4", title: "Remove needs a reason, and keeps the record", steps: "Open a beneficiary staff entered who is not enrolled. Open Remove this record. Press Remove with no reason, then choose a reason, press Remove and confirm.", see: "First it asks for the reason. Then the question says the record and its history are kept. The beneficiary leaves the list.", since: D },
    { id: "ben-5", title: "An enrolled beneficiary is not removed", steps: "Try to remove a beneficiary who is enrolled.", see: "Refused: end the enrolment first, so the gift can go to another beneficiary.", since: D },
    { id: "ben-6", title: "Whoever entered it removes it", steps: "Open a beneficiary a partner entered (it has the partner's own ID filled in).", see: "No Remove block. A line says it was entered by that partner, so only they can remove it, and that you can switch Active off.", since: D },
    { id: "ben-7", title: "Removed records", steps: "At the foot of Beneficiaries open Removed records. Press Open on one, give a reason, and open it.", see: "Before opening: only the ID, the reason and the date, no name. After: the record read only, with your name and reason written on it.", needs: "start-2", since: D },
    { id: "ben-8", title: "Put a removed record back", steps: "On an opened record press Put back in the register and confirm.", see: "It is back in the list, inactive.", needs: "ben-7", since: D },
    { id: "ben-9", title: "Erase for good needs the legal reason", steps: "Open a beneficiary, the erase block. Press Erase for good with nothing typed, then with the ID only.", see: "It asks for the ID, then for the legal reason. Do not go further unless you mean to erase the sample record.", since: D },
  ] },
];

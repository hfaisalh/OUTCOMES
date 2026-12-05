/**
 * checks-work.ts
 *
 * What it does: the second half of the testing checklist (DECISIONS 510): the work itself and everyone who takes part in it (Assignment to Progress, Communications, Users, the partner's and the funder's own screens, the chain across three sandboxes, the platform console, and what can only be tried on Stage).
 * Who calls it: all-checks.ts. Depends on: the shapes in checks.ts. Words only, no rules.
 *
 * Rule: as in checks-setup.ts. Change the words or raise `rev` when the thing tested changes; never reuse an id.
 */

import type { Group } from "./checks.js";

const D = "04/12/26";

export const WORK_GROUPS: Group[] = [
  { id: "assign", name: "8. Assignment, Confirmation and Allocate", about: "Which partner delivers a gift, the partner's answer, then which beneficiary or outcome it supports.", checks: [
    { id: "asg-1", title: "Assign automatically", steps: "Assignment. Press Assign automatically, then Confirm all suggestions.", see: "Gifts are given to partners that can deliver them, in numbered batches. Anything that cannot be assigned says why." },
    { id: "asg-2", title: "Reset asks first", steps: "Press Reset on Assignment, then Cancel.", see: "It asks Reset assignments? and changes nothing on Cancel.", since: D },
    { id: "asg-3", title: "The partner's answers", steps: "Confirmation. Open a batch.", see: "Each gift accepted, refused with a reason, or still waiting." },
    { id: "asg-4", title: "Allocate automatically", steps: "Allocate. Press Allocate automatically.", see: "Accepted gifts are placed on enrolled beneficiaries or on outcomes. A sponsorship fills a beneficiary's places.", needs: "asg-1" },
    { id: "asg-5", title: "Reset allocations asks first", steps: "Press Reset allocations, then Cancel.", see: "It asks first and changes nothing on Cancel.", since: D },
  ] },
  { id: "progress", name: "9. Progress", about: "The stages of delivery, your review, and the donor's report.", checks: [
    { id: "prg-1", title: "Stages and review", steps: "Progress. Open a gift that is part-way.", see: "The steps done and due. A step a partner reported waits for your review." },
    { id: "prg-2", title: "Complete and report", steps: "Take one gift to complete.", see: "Its report can be made, and the gift shows as complete on Gifts and the Dashboard.", needs: "asg-4" },
    { id: "prg-3", title: "Dashboard", steps: "Open the Dashboard from the side menu.", see: "The gift journey tiles and the charts. Clicking a part of a chart opens the gifts behind it." },
    { id: "prg-4", title: "From the Dashboard to the work", steps: "On the Dashboard's river chart press Waiting for the partner, then press a line of the list that opens. Go back and do the same with Reported to the donor.", see: "A line of Waiting for the partner opens that gift's batch on Confirmation, ready to answer. A line of Reported to the donor opens the gift's Progress window, on its donor report where it has one. A gift with nowhere to go opens its details.", needs: "asg-4", since: D },
    { id: "pj-dates", title: "A project's dates, and whether it is on time", steps: "Projects. Open a project. On Details give it a Start a month ago and a Planned end a week ago, a Place and a Lead, and Save. Then give it a Finished on date after the planned end and Save again.", see: "The list gains a Standing column: Running late with the days, then Completed late once it has a finished date. A project with no dates shows a dash. Nothing scrolls sideways on a wide screen.", since: "05/12/26" },
    { id: "pj-diary", title: "The updates diary", steps: "Open the same project and its Diary tab. Add an update dated last week. Add another in another language. Try to add an empty one, and one with a link that starts http://.", see: "Updates are listed newest first, as typed, with who added them. The empty one and the http link are refused beside the Add button and your typing stays. The top of the tab says how the project stands.", needs: "pj-dates", since: "05/12/26" },
    { id: "pj-wait", title: "Blocked, waiting for", steps: "Add an update with Waiting for filled in (for example Accounts). Close the window. Press the line in the Waiting for card. Press No longer waiting.", see: "The Projects page shows a Waiting for card with the project, who is waited for and the days. Its line opens the project on its Diary. After No longer waiting, the update says how long the wait was and the card is gone.", needs: "pj-diary", since: "05/12/26" },
    { id: "pj-dist", title: "Record a distribution", steps: "Open a project and its Distributions tab. Record one: a date last week, a place, a lead, 120 reached counted as Households, and two things given with their numbers. Try one with no place, and one with a thing but no number.", see: "Tiles add up the distributions, places, people or households reached and each thing given. The list has one line an event, newest first. The two bad ones are refused beside the button and your typing stays.", since: "05/12/26" },
    { id: "pj-ppr", title: "The period report of a month", steps: "Open the project's Reports tab. Choose the month of the distribution. Press Copy as text, then Print or save as PDF.", see: "A report for that month: summary, work received, progress to date, distributions in the period beside the total to date, the month's updates, and what is waited for. A section with nothing says so. The print shows only the report.", needs: "pj-dist", since: "05/12/26" },
    { id: "pj-pcr", title: "The completion report and the actual cost", steps: "On Reports choose Completion report. Type an actual cost, a three letter currency and a note, and press Save actual cost. Try a cost that is not a number.", see: "The report says how the project ended against its dates, everything delivered, and under Money the approved value, the actual cost, and what remains or by how much it is over. The bad figure is refused and stays typed. A role that does not show costs has no actual cost box.", needs: "pj-ppr", since: "05/12/26" },
  ] },
  { id: "comms", name: "10. Templates and Communications", about: "What donors are told. Nothing is sent from a sandbox.", checks: [
    { id: "com-1", title: "The outbox", steps: "Settings, Communications.", see: "Messages made for donors, none sent. Each can be previewed." },
    { id: "com-4", title: "Approve several messages together", steps: "Load the sample scenario again if this sandbox was made before 05/12/26. On Communications press Build today's instructions: the sample makes two messages. Press the To approve tile, tick the box in the heading (it ticks every message shown), then Approve chosen and confirm.", see: "Before approving, Download and Send count 0. The question says how many will be approved. After Yes they read Approved, the To approve tile is 0, and Download all approved counts them.", needs: "com-1", since: "05/12/26" },
    { id: "com-5", title: "Withdraw an approval", steps: "Tick one approved message and press Withdraw approval, then confirm. Open another message and use Approve or Withdraw approval in its own panel.", see: "It reads To approve again and is no longer counted for Download or Send. Its panel says who approved it and when.", needs: "com-4", since: "05/12/26" },
    { id: "com-2", title: "Removing a message asks first", steps: "Remove one message. Cancel, then confirm.", see: "It asks Remove this message? and says it is not sent.", since: D },
    { id: "com-3", title: "A template", steps: "Settings, Templates. Open one and change a line, then save.", see: "The preview follows what you typed. Removing a template asks first." },
  ] },
  { id: "users", name: "11. Users and roles", about: "Who signs in and what each may do.", checks: [
    { id: "usr-signin", title: "The sign-in page", steps: "Sign out (your name at the top, Sign out). Look at the page, then make the window narrow like a phone.", see: "Two halves: on the left the name with what it stands for (Accountable Management of the Aid Lifecycle) and what it is (a headline, three points and one gift's journey), on the right the sign-in form, From the CRM, the demo link and the version. On a narrow window the left half is a short band above the form, and nothing scrolls sideways.", since: "05/12/26" },
    { id: "usr-1", title: "People by type", steps: "Settings, Users.", see: "Tabs for your own people, partners' people and funders' people, with the sample sign-ins." },
    { id: "usr-2", title: "Removing a person asks in the page", steps: "Press the bin on a sample person, then Cancel.", see: "The question appears inside the page, not as a grey browser box, and Cancel removes nobody.", since: D },
    { id: "usr-3", title: "Roles and levels", steps: "Users, Roles. Open a role and change its level in Beneficiaries to View.", see: "A person with that role can read Beneficiaries and change nothing. Removing or opening a removed record needs the Delete level.", rev: 1, since: D },
  ] },
  { id: "partner", name: "12. The partner's own screen", about: "What a partner sees and does. Use the account menu (top right), Look at the app as a partner.", checks: [
    { id: "pt-1", title: "Batches: accept and refuse", steps: "As a partner, open a batch. Accept one gift. Refuse another, first with no reason, then with one.", see: "Refusing needs a reason. Staff see both answers on Confirmation." },
    { id: "pt-2", title: "The partner adds a beneficiary", steps: "As a partner, add a beneficiary with a name and a project.", see: "It is saved and the message says where the person stands. Staff see it on Beneficiaries, given by that partner." },
    { id: "pt-3", title: "The partner removes what it entered", steps: "As the partner, open the beneficiary you just added. Open Remove this record, choose a reason, Remove and confirm.", see: "It leaves the partner's list. As staff, it is under Removed records, removed by the partner.", needs: "pt-2", since: D },
    { id: "pt-4", title: "The partner cannot remove what staff entered", steps: "As the partner, open a beneficiary staff entered and gave to this partner.", see: "A line says it was entered by the organisation, so only they can remove it. No Remove block.", since: D },
    { id: "pt-5", title: "Price requests and costs", steps: "As a partner, answer a price request, and add then remove a cost.", see: "The price request says it is not an order. Removing the cost asks in the page first.", since: D },
    { id: "pt-6", title: "A partner never sees the funder", steps: "As a partner, look everywhere for a funder's name or price.", see: "None is shown." },
  ] },
  { id: "funder", name: "13. The funder's own screen", about: "What a funder sees. Account menu, Look at the app as a funder.", checks: [
    { id: "fd-1", title: "Waiting for approval", steps: "As Sample Supporter Foundation, look at what waits for you.", see: "SAMPLE-P2 and the amendment to SAMPLE-P1 wait for approval, with the notice of what changed." },
    { id: "fd-2", title: "Approve, and watch the work", steps: "Approve one. Open SAMPLE-P1 and its progress.", see: "Approving releases what is due. Each line shows what was agreed, released and delivered. No partner is named." },
  ] },
  { id: "chain", name: "14. The chain: funder, middle organisation, partner", about: "A gift followed across three sandboxes. Needs a test world, made by the AMAL Platform administrator on the platform console.", checks: [
    { id: "ch-1", title: "A test world is three sandboxes", steps: "Platform console, Organisations. Find the three named Test world, with the same number.", see: "Funding organisation, a super partner (the middle organisation), and a partner of the middle organisation.", rev: 1, since: D },
    { id: "ch-2", title: "The funder's side: delegated gifts", steps: "Enter the Funding organisation. Open Gifts and Confirmation.", see: "Some gifts of its super partner are marked Delegated. Others still wait for the super partner's answer, to try by hand.", needs: "ch-1" },
    { id: "ch-3", title: "The middle organisation receives them", steps: "Enter the super partner's sandbox. Open Gifts.", see: "The delegated gifts are here as batches from the organisation that funds it. No donor of the funder is shown.", needs: "ch-2" },
    { id: "ch-4", title: "The middle organisation passes some on", steps: "In the middle organisation, open Partners and its own super partner. Open Gifts and Confirmation.", see: "It has delegated some of its gifts one level down, in the same way.", needs: "ch-3", since: D },
    { id: "ch-5", title: "The partner at the end delivers", steps: "Enter the third sandbox. Open Gifts, then Progress.", see: "The gifts handed down are here, assigned to its own partners and followed, the first to complete.", needs: "ch-4", since: D },
    { id: "ch-6", title: "Each sandbox has the whole sample", steps: "In each of the three, look at Organisation (Reps), Proposals (Funder payments waiting) and Beneficiaries (Removed records).", see: "All three are there in each, so every check above can be done in any of them.", needs: "ch-1", since: D },
  ] },
  { id: "platform", name: "15. Platform console (AMAL Platform administrator)", about: "Across organisations. Only the AMAL Platform administrator sees it.", checks: [
    { id: "pf-1", title: "Make a test world", steps: "Press Make a test world and wait.", see: "Ten steps are listed as they finish, ending with the chain of three sandboxes.", rev: 1, since: D },
    { id: "pf-2", title: "Internal or External", steps: "Open an organisation's Details. Change Internal or external and save. Open Make an organisation.", see: "An Internal pill shows on the list for an internal one. A new organisation is External unless chosen otherwise.", since: D },
    { id: "pf-5", title: "The organisations fit the screen", steps: "Look at the Organisations list, then press Details on one and go through its tabs.", see: "Each organisation is on one line and the list does not scroll sideways. Details opens a window with four tabs: Details (all its figures, name and kind), People, Features and Delete. Flipping a feature keeps you on the Features tab.", since: D },
    { id: "pf-3", title: "Removing a link or a role asks in the page", steps: "On Links press Remove on a link, then Cancel. On Privileges do the same for a role you added.", see: "Each asks inside the page and removes nothing on Cancel.", since: D },
    { id: "pf-4", title: "Delete a sandbox", steps: "Delete a sandbox you no longer need, typing DELETE.", see: "Only a sandbox can be deleted. A test world's sandboxes can go together." },
  ] },
  { id: "stage", name: "17. Only on Stage (needs the real CRM)", about: "These cannot be tried in a sandbox. They are listed so nothing is forgotten.", checks: [
    { id: "st-1", title: "Order number from the order reference", steps: "On Stage press Read everything again, then open a website gift.", see: "The gift has its order number, read from the end of the order reference.", where: "stage", since: D },
    { id: "st-2", title: "The site lock on a real read", steps: "Set CRM sites to GB and run a pick-up.", see: "Lines from any other site are left out, and the pick-up says how many, by site.", where: "stage", since: D },
    { id: "st-3", title: "The shared CRM connection", steps: "Set the organisation Internal and its sites, then on Data press Share this connection. In another internal organisation press Use the shared connection.", see: "The second organisation reads with no key typed, and takes only its own sites.", where: "stage", since: D },
    { id: "st-4", title: "A corrected plan comes again", steps: "After the CRM developer's change: correct a plan's item in the CRM, then run a pick-up.", see: "The gift shows the corrected item with no Read everything again.", where: "stage", since: D },
  ] },
];

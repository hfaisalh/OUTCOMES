/**
 * rules.ts
 *
 * What it does: the plain-English list of the rules OUTCOMES follows when it works by itself (DECISIONS 283): how a gift is assigned to a partner, how a partner confirms, how a gift finds its beneficiary or outcome, how a person gets off the waiting list, and when a place is released. Each rule says where it comes from, and the numbers in it are the ones in use now, so the list cannot drift from what the system does.
 * Who calls it: the Automation rules page (app/setup/rules-page.ts) and the tests. Depends on the default values the rules themselves use. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: the live settings come in (grace days, whether an ID is needed, the default batch size); the sections come out, in the order a gift travels. The page adds the controls for the settings that can be changed.
 *
 * Rules: this file only describes. The behaviour itself stays in modules 07, 08, 09 and 11, and each line here names its decision so a developer can find the code. When a rule changes there, its line here changes with it, and the test below that names each decision is the reminder.
 */

import { DEFAULT_STEPS, orderText, type Step } from "../09-allocation/order.js";
import { DEFAULT_BATCH_SIZE } from "../08-assignment/batches.js";
import { DEFAULT_CONFIRM_DAYS } from "../11-confirmation/confirmation.js";
import { DEFAULT_GRACE_DAYS } from "../05-outcomes/outcomes.js";
import { payRulesOf, type SavedPayRules } from "../04b-commitments/pay-rules.js";

// --- Types ---
export interface Rule { text: string; decision: string } // decision: where the rule comes from, for example "DECISIONS 183"
export interface RuleSection { code: string[]; id: "register" | "reading" | "access" | "costs" | "assign" | "confirm" | "allocate" | "waiting" | "release" | "agreements" | "lifecycle" | "delivery" | "reporting" | "timing" | "automatic"; title: string; intro: string; rules: Rule[] }
export interface LiveSettings { graceDays: number; renewalDays?: number; requireRef: boolean; batchSize?: number; steps?: Step[]; payRules?: SavedPayRules }

// --- The rules, in the order a gift travels ---
export function automationRules(s: LiveSettings): RuleSection[] {
  const batch = s.batchSize ?? DEFAULT_BATCH_SIZE;
  const pay = payRulesOf(s.payRules);
  return [
    { code: ["modules/07-beneficiaries"], id: "register", title: "Beneficiaries and who they are", intro: "The people and households that receive what gifts deliver, kept so the same child is never entered twice.", rules: [
      { text: "Every beneficiary has one permanent ID with its kind's prefix (PRS-0001 for a person, HH-0001 for a household). A number is never used twice, even after a record is removed.", decision: "DECISIONS 163" },
      { text: "The same national ID or B-form number is the same person, whatever the name. Otherwise the same name and date of birth is the same person (a household: the same name and area) and is refused with the ID it matches. The same name alone is a possible match and is refused until a person says it is a different one.", decision: "DECISIONS 163, 164" },
      { text: "A person who belongs to a household cannot be removed until taken out of it, and a beneficiary who is enrolled cannot be removed, only made inactive.", decision: "DECISIONS 163" },
      { text: "Contact details are never kept here: they stay in the CRM or with the partner. Child data is sensitive, so only a name, date of birth, guardian's name and area are held.", decision: "DECISIONS 163, 164" },
    ] },
    { code: ["modules/04b-commitments", "modules/28-salesforce-import"], id: "reading", title: "Reading payments", intro: "How Amal Platform makes sense of payments before a gift travels. The numbers can be changed beside these rules.", rules: [
      { text: `Gifts uploaded from Salesforce files: only lines tagged implementable. A gift the CRM files already brought (same order number, date within ${pay.orderDays} days) is left out, and one that looks the same without a number (same item and price within ${pay.alikeDays} days, same donor or name) is held for a person. Unpaid, future dated, part shares, quantities above ${pay.maxQuantity} and donors with no number are not loaded.`, decision: "DECISIONS 386, 388, 395" },
      { text: `A recurring sponsorship from Salesforce is worked out from its payments: same donor, activity and amount ${pay.minGap} to ${pay.maxGap} days apart is one plan, active if paid within ${pay.activeDays} days of the newest payment in the file. A single payment that may belong to a plan, or covers ${pay.monthsHeld} months or more, is held for a person.`, decision: "DECISIONS 386, 389, 395" },
      { text: `A Salesforce donor is the CRM donor of any gift both systems hold. For the others, the files are compared by order number, name, email, phone and postcode (the details themselves are not saved). A clear match is the very same name plus one of the other four agreeing, with nothing pointing to a second donor. ${pay.autoDonors ? "Clear matches are joined without asking. This is switched on." : "Clear matches are also asked about. Joining without asking is switched off."} The rest are asked about in Needs attention. Every join can be undone.`, decision: "DECISIONS 386, 403, 405" },
      { text: pay.joinParts ? "A Salesforce monthly payment recorded as two or more lines on one day is one payment, when the parts are different amounts, none of them is paid on any other day, and together they equal another month's payment. This is switched on." : "Lines paid on one day are never added together. This is switched off.", decision: "DECISIONS 392, 395" },
      { text: pay.stallGifts ? `A recurring gift whose payment is more than ${s.graceDays} days late is stalled: it is not offered to a partner, and it already asks no place. While it is late and within those days, a payment reminder is made, partner or not. This is switched on.` : "Stalled gifts are switched off: a late gift can still be offered to a partner, and only assigned monthly gifts get a payment reminder.", decision: "DECISIONS 394, 399" },
      { text: `A cancelled recurring plan keeps its place until ${pay.holdDays} days after its next expected payment. A new plan from the same donor for the same benefit, first paid within ${pay.matchDays} days of the expected date, is asked about: until answered the place is kept and the new plan is given none.`, decision: "DECISIONS 383, 395" },
    ] },
    { code: ["modules/08-assignment", "modules/28-salesforce-import"], id: "assign", title: "Assigning a gift to a partner", intro: "A released gift is handed to a partner. A workflow set to Automatic does it at once; one set to Suggest only shows the suggestion and a person confirms it.", rules: [
      { text: "A gift whose CRM item cannot say what is owed (no workflow, or a custom amount) can be given a benefit by hand, for that gift or its whole plan, until a partner accepts it.", decision: "DECISIONS 384" },
      { text: "Which gifts: those routed to a workflow, not excluded, not a custom amount (those are done by hand) and not assigned already. A recurring gift is one assignment however many payments it has, and all its payments go to the same partner.", decision: "DECISIONS 172" },
      { text: "A plan that is paused, cancelled or completed is parked: it is not assigned, and an assignment it had stops using the partner's room until the plan runs again.", decision: "DECISIONS 185" },
      { text: "Which partners: a gift for a project goes to that project's partners, in the project's order, and the project must offer the benefit. A gift with no project goes to any partner that delivers the item.", decision: "DECISIONS 154" },
      { text: "A partner is eligible when it is active, its due diligence is approved and in date, it delivers the item, and its capacity for the item is not 0.", decision: "DECISIONS 154" },
      { text: "Room for a sponsorship (beneficiary first): the units that make one whole beneficiary, for each beneficiary the partner gave that is enrolled for the benefit, less what is already assigned to it. A partner with none of its own has no room. A capacity typed on the partner is only a ceiling.", decision: "DECISIONS 183" },
      { text: "Room for any other type: the partner's typed capacity for the item. If a gift's units do not fit, the next partner is tried. A partner with no capacity set has no limit.", decision: "DECISIONS 183" },
      { text: "Order: gifts marked Priority first (when the workflow lets an urgent gift jump ahead), then the oldest payment first, so the order is the same every time. A person marks a gift Priority in the gift's window. It changes the order only: a gift with no partner room still waits.", decision: "DECISIONS 138, 284" },
      { text: "A gift already assigned can be moved to another eligible partner only when its workflow allows reassigning. A gift with no one to go to waits, with the reason, for a person.", decision: "DECISIONS 138" },
      { text: `A partner's gifts come in batches of ${batch} (a partner can have its own batch size).`, decision: "DECISIONS 203" },
    ] },
    { code: ["modules/11-confirmation"], id: "confirm", title: "Confirmation by the partner", intro: "The partner accepts or refuses each batch it is given.", rules: [
      { text: `The partner has ${DEFAULT_CONFIRM_DAYS} days to accept or refuse a batch unless its workflow says otherwise (0 to 60).`, decision: "DECISIONS 139" },
      { text: "A refused batch goes back to Assignment with the partner's reason, so another partner can be chosen.", decision: "DECISIONS 254" },
      { text: "A partner that holds a parked outcome ready for the gift's benefit is confirmed for it automatically.", decision: "DECISIONS 231" },
      { text: "The work carries on while it waits for an answer: allocation does not wait for the partner, so nothing is delayed. A refusal sends the work back to Assignment for another partner.", decision: "DECISIONS 346" },
    ] },
    { code: ["modules/09-allocation"], id: "allocate", title: "Allocating a gift to a beneficiary or an outcome", intro: "Once a gift has a confirmed partner it is allocated: it fills a place of a beneficiary, or it creates an outcome.", rules: [
      { text: "A gift supports only a beneficiary enrolled in a cluster run by the gift's assigned partner. A project with one partner is run by it. If the gift or the cluster moves to another partner, that allocation ends and is kept as history.", decision: "DECISIONS 373" },
      { text: "A gift for a type where the beneficiary comes first (sponsorship) fills an open place: an enrolled, approved beneficiary in a cluster of the gift's project, for that benefit. A person must be Ready.", decision: "DECISIONS 175" },
      { text: "Which project: a gift that carries a project fills that project's places only. A gift with no project goes to any project that offers the benefit and has the gift's partner among its partners.", decision: "DECISIONS 175" },
      { text: `Which place, in this order: the previous beneficiary of a plan that runs again; then ${orderText(s.steps ?? DEFAULT_STEPS)}; then the earliest enrolled. The steps in the middle can be put in another order or switched off on this page.`, decision: "DECISIONS 183, 186, 282, 293" },
      { text: "Gifts are looked after in this order: those marked Priority first, then the oldest payment first, so a Priority gift gets the place or outcome before the others.", decision: "DECISIONS 284" },
      { text: "A gift goes whole into one place. If none can take all of it, it is spread over the places that have room, the lowest fill first, if together they can take all of it.", decision: "DECISIONS 181" },
      { text: "A gift for a type where the gift comes first (a pump, a camp), or with no beneficiary (a mosque), creates an outcome. The partner's own parked outcome for the benefit is taken first, one marked Priority before an older one.", decision: "DECISIONS 209, 282" },
      { text: "A gift smaller than a whole outcome (a share of a house or a well) joins an open outcome of the same benefit, project and partner, the fullest first, until the outcome holds its whole units; then the next gift starts a new one. The outcome lists every donor and each donor's units. A project can switch this off, and then each gift makes its own outcome. A gift that stops opens room again.", decision: "DECISIONS 341" },
      { text: s.requireRef ? "A gift is allocated only to a beneficiary that has an ID. This is switched on." : "A gift may be allocated to a beneficiary without an ID. A setting can require an ID.", decision: "DECISIONS 75" },
      { text: "A gift with no one to fund waits, with the reason: no one is enrolled for the benefit, every beneficiary is already fully funded, or the item has no type yet.", decision: "DECISIONS 178" },
      { text: "Nothing is deleted. An allocation ends with a reason (plan paused, cancelled or completed, the beneficiary left, taken back) and is kept as history.", decision: "DECISIONS 186" },
    ] },
    { code: ["modules/07-beneficiaries"], id: "waiting", title: "The waiting list and enrolment", intro: "How a person becomes ready, and who is next when a vacancy opens.", rules: [
      { text: "A person with a target project is marked Ready when the date of birth, the guardian and the ID number are all given, and Needs review (with what is missing) when not. A decision a person made is never changed by the system.", decision: "DECISIONS 246" },
      { text: "The waiting list of a project is the Ready persons who have that project as their target and have never been enrolled in it. Priority first, then first come first served by the date registered.", decision: "DECISIONS 246, 247" },
      { text: "A project with Enrol automatically on enrols the next in line whenever it has room, into the top cluster with the most vacancies, for the first benefit that takes a person. Room opens when an enrolment ends or a cluster is added or made bigger.", decision: "DECISIONS 246" },
    ] },
    { code: ["modules/09-allocation/missed-payment.ts"], id: "release", title: "A sponsor who stops paying", intro: "What happens when a payment does not arrive.", rules: [
      { text: `A gift is behind when its plan's next payment is overdue. Up to ${s.graceDays} days behind is only a warning: the place is kept, the partner is told the payment is behind, and the reports carry on with a reminder that the beneficiary will be detached from the sponsorship if payments do not go through.`, decision: "DECISIONS 74, 339" },
      { text: `More than ${s.graceDays} days behind, the gift is listed under Release approvals on Allocate. Nothing is released by itself. A manager releases the place, or chooses Keep waiting for 1 to 90 days (for a sponsor who says the payment is coming). Who chose, and when, is recorded.`, decision: "DECISIONS 74, 339" },
      { text: "A released place is freed, kept as history, and the partner is told which beneficiary is free again. While the sponsor is behind the gift asks for no new place. When the payment arrives the gift is allocated again, and offered its previous beneficiary if still free.", decision: "DECISIONS 186, 339" },
      { text: "A payment that arrives takes the gift off the list on its own, and any Keep waiting is forgotten.", decision: "DECISIONS 339" },
    ] },
    { code: ["modules/19-agreements"], id: "agreements", title: "Agreements with a partner", intro: "The rate agreed for each benefit, and how it changes.", rules: [
      { text: "An agreement holds a rate for each benefit a partner delivers, from a date. The organisation approves it, then the partner approves it. It is active only when both have approved, from its start day.", decision: "DECISIONS 343" },
      { text: "Nothing is edited once approved. A price change is made by revising: the new version starts from every rate of the agreement it follows, shows what is different, and asks for confirmation before leaving a benefit out. When both approve it, the one before ends the day before it starts and stays in the library as history. A partner can decline with a reason, and the organisation corrects it and sends it again.", decision: "DECISIONS 343" },
      { text: "Each assignment records the agreement in force on the day it was made, if there is one, so a later price never changes work already given out. An agreement is never required: it can be attached at any time and no stage waits for it. A partner sees only its own agreements, and never a draft.", decision: "DECISIONS 343, 346" },
    ] },
    { code: ["modules/09-allocation/lifecycle.ts", "modules/09-allocation/pooling.ts"], id: "lifecycle", title: "Renewals, and a beneficiary who ends", intro: "How a sponsorship carries on, and what happens when the beneficiary leaves.", rules: [
      { text: `When a sponsor's plan is completed, the beneficiary is kept for that sponsor and that benefit for ${s.renewalDays ?? 60} days. A new recurring gift from the same sponsor for the same benefit in that time takes the beneficiary back, and no one else is given that place meanwhile. A cancelled or released plan keeps nothing.`, decision: "DECISIONS 340" },
      { text: "When a beneficiary ends (leaves, is handed over, or no longer qualifies), the benefit's type decides. Where sponsors are offered a new beneficiary automatically, the next Allocate run gives each sponsor one. Where a person decides, the gift waits and says why until a person chooses a beneficiary for it.", decision: "DECISIONS 148, 340" },
      { text: "Nothing is deleted. The ended allocation stays as history, with the day and the reason, so the sponsor's report can say what happened.", decision: "DECISIONS 186, 340" },
    ] },
    { code: ["modules/12-progress"], id: "delivery", title: "Delivery, review and fulfilment", intro: "What happens after a gift is allocated, until the work is accepted.", rules: [
      { text: "Delivered is when every phase of the workflow is done. A phase is due its days after the one before it (the first, after the gift was allocated). Late is advice: nothing moves by itself.", decision: "DECISIONS 232, 324" },
      { text: "When the workflow asks the organisation to review, a person marks the work Reviewed, or rejects it with a reason. A rejection opens the last phase again for the partner, who sees the reason and the last day. A workflow with no phases adds the step Put right by the partner.", decision: "DECISIONS 320, 322" },
      { text: "Fulfilled is the stage the workflow calls fulfilled: allocated, delivered or complete. From then the gift counts as fulfilled and its clock stops, whatever the workflow does next.", decision: "DECISIONS 316" },
      { text: "A shared outcome (several gifts funding one) is one piece of work. It is collecting until its gifts reach the whole, and has no start, no clock and no steps until then. It starts the day it was funded, a step is taken once for every gift in it, and each donor's report says their gift helped fund it with others.", decision: "DECISIONS 342" },
      { text: "A batch is closed by a person, once every gift in it has completed its first round.", decision: "DECISIONS 232, 319" },
    ] },
    { code: ["modules/12-progress", "modules/22-templates"], id: "reporting", title: "Reporting that repeats", intro: "For a living gift, such as a sponsorship, where payments keep coming.", rules: [
      { text: "A living workflow repeats its report on its cycle for as long as payments continue. Each round is Report, then Complete, and the next Report falls due one cycle after the last Complete.", decision: "DECISIONS 317, 319" },
      { text: "The loop ends, and the gift goes on to Feedback, when its plan was completed or when the months set for reporting have passed since the first report.", decision: "DECISIONS 318, 319" },
      { text: "If the plan is paused or cancelled, or the beneficiary leaves, the allocation ends. The gift falls back to before allocation and is no longer followed. Allocated again, its rounds start afresh.", decision: "DECISIONS 186, 319" },
      { text: "What each report, reminder and feedback request says comes from a template. A workflow uses the template it was given, else a default picked from what the workflow is (a sponsorship that repeats, a gift delivered once, work in phases, an activity). Nobody has to match them by hand.", decision: "DECISIONS 350, 351" },
    ] },
    { code: ["modules/02-project-rules/timeline.ts"], id: "timing", title: "How the clock runs", intro: "When a gift's journey starts, and how long it has.", rules: [
      { text: "A single payment starts the journey the day it is paid. A workflow that releases only when fully paid starts it at the last payment; any other starts it at the first.", decision: "DECISIONS 316" },
      { text: "Each benefit has the days to fulfil a gift, counted from the start of the journey (90 unless the benefit says otherwise). The partner sees the last day.", decision: "DECISIONS 315, 316" },
      { text: "The Dashboard reads a gift's age in quarters of that time, so every benefit is measured the same way.", decision: "DECISIONS 311" },
    ] },
    { code: ["modules/13-partner-portal", "modules/00-platform"], id: "access", title: "Who sees what, and what is switched on", intro: "What each kind of person may see and do, and what is kept apart.", rules: [
      { text: "A role is only a named set of permissions. What a person may do is decided by the permissions, never by the role's name. A person with none sees nothing, and an unknown role is given none, never the administrator.", decision: "DECISIONS 91" },
      { text: "A partner sees only its own profile, projects, beneficiaries, gifts and agreements, and its own inbox and costs. It never sees another partner's data, and never any donor detail: no donor name, ID, group, contact, order reference or gift amount. The only money it sees is its own agreed rates and its own costs.", decision: "DECISIONS 249, 259" },
      { text: "A household shows a partner only the members that partner gave. A partner can change only its own profile, its own beneficiaries and its own costs.", decision: "DECISIONS 249, 281" },
      { text: "A platform administrator keeps one account apart from every organisation, may open any organisation, and sees only counts there until it opens one. Everything it changes is written to that organisation's change log with its name.", decision: "DECISIONS 333, 336" },
      { text: "A new feature ships switched off for every organisation, and is switched on for one organisation at a time. A switched-off feature is hidden and changes none of its data. Sample data can be loaded only in a sandbox, and can be removed anywhere.", decision: "DECISIONS 332, 337" },
      { text: "Every save is written to the change log with who made it and which request, so what changed and when can be read afterwards.", decision: "DECISIONS 235" },
    ] },
    { code: ["modules/15-partner-costs"], id: "costs", title: "Partner costs", intro: "What a partner spends beyond the rate for each gift.", rules: [
      { text: "A partner records its own costs (administration, marketing, media and so on), for reporting only. A cost has an amount above zero, a date, a category and a currency, and may be for one benefit it delivers.", decision: "DECISIONS 280, 290" },
      { text: "Amal Platform does not manage money. A cost is never paid, approved, matched to a gift or taken from anything. Totals are given for each currency and never mixed.", decision: "DECISIONS 280" },
    ] },
    { code: ["modules/18-automation"], id: "automatic", title: "Reminders, moving gifts and the daily run", intro: "What Amal Platform does by itself, and when. Every number here is a setting.", rules: [
      { text: "Once a day, after the CRM pick-up, Amal Platform can run by itself. It does, in order: the sweep (reminders, and moving unanswered gifts), then Assign, then Allocate. Reminders, Assign and Allocate each have a switch. Assign and Allocate are off until switched on, and Assign still follows each workflow's Automatic or Suggest setting.", decision: "DECISIONS 326" },
      { text: "A partner is reminded the set number of days before a deadline (an answer, or a phase to finish) and each day it is late: one message for each partner and deadline, not one for each gift.", decision: "DECISIONS 326" },
      { text: "A gift the partner has not answered moves to another partner when its workflow sets the days: that many days after the deadline. Only unanswered gifts move: a gift the partner accepted stays, even in the same batch. The move is recorded as a refusal (No answer within the days), the same partner is not chosen again, and the partner is told.", decision: "DECISIONS 326" },
      { text: "A partner reads its messages behind the bell on its own screen: reminders, late notices, gifts moved away, work sent back at review and new batches. A message holds no donor details.", decision: "DECISIONS 326" },
      { text: "Run now does the same by hand, and the Rules page shows what the last run did.", decision: "DECISIONS 326" },
    ] },
  ];
}

export { DEFAULT_GRACE_DAYS };

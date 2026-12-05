/**
 * flow-steps.ts
 *
 * What it does: the plain-English description of each step of the workflow chart (DECISIONS 347): what the step is, the rules it applies, what it needs, and what happens when it goes wrong. It describes how the engine works for any organisation, so it holds no figures, no names of items and no wording that belongs to a report template.
 * Who calls it: the flow chart (app/setup/workflow-flowchart.ts) draws the short lines above and below each step, and the Workflows page shows the longer words for the step that is open. The tests use it to check every step can be traced. Depends on: nothing. Pure: no database, no screen, so it can be ported (CLAUDE.md rule 4).
 * Data flow: static text in, text out. What a workflow decides (days, phases, switches) is set in the panel under the chart, never here.
 *
 * Rules:
 * - Rule: a stage (rectangle) is where the work waits or what it becomes. A process (diamond) is a step where someone acts or decides, and it can say no.
 * - Rule: each step names the code that applies it and the decisions it comes from, and a test fails if either does not exist, so the chart cannot claim what the engine does not do.
 * - Rule (DECISIONS 346): the partner's acceptance is recorded and nothing waits for it, and an agreement is never required, so neither appears as a need.
 */

export interface FlowStep {
  id: string;
  title: string; // the name on the chart
  kind: "stage" | "process";
  panel: number | null; // the settings panel it opens under the chart, null when it has none
  built: boolean; // false for a step that is drawn but the system does not do yet
  flag?: "approve" | "feedback"; // the workflow switch that turns the step off
  above: string[]; // short rule lines, hung above the step
  below: string[]; // short need lines, hung below the step
  is: string;
  rules: string[];
  needs: string[];
  wrong: string;
  code: string[];
  decisions: string;
}

export const FLOW_STEPS: FlowStep[] = [
  { id: "gift", title: "Gift", kind: "stage", panel: null, built: true, above: ["A paid gift reaches", "AMAL Platform from", "the CRM's files"], below: ["A recent copy of", "the CRM's gifts"],
    is: "A donor pays, and the gift reaches AMAL Platform from the CRM.",
    rules: ["Gifts arrive from the CRM's files, and are checked against what is already held.", "A gift is never lost: anything that cannot be used yet waits to be sorted."],
    needs: ["A recent copy of the CRM's gifts"], wrong: "A gift that cannot be read waits in a list for a person to fix.", code: ["modules/01c-crm-connector"], decisions: "DECISIONS 28, 31" },
  { id: "workorder", title: "Work order", kind: "stage", panel: 1, built: true, above: ["Each paid gift is", "converted into units", "of the benefit"], below: ["The gift's item linked", "to a workflow"],
    is: "The gift is converted into units of the benefit it pays for, so it can be handed out and tracked as work to do.",
    rules: ["Each paid gift becomes a work order, counted in units: the quantity the CRM sent times its bundle size, for example a share of a child's sponsorship.", "A gift that repeats is one piece of work, however many payments it has.", "Only gifts for items that need feedback are turned into work orders."],
    needs: ["The gift's item is linked to a workflow"], wrong: "A gift whose item is not linked waits for a person to link it. Nothing is lost.", code: ["modules/01c-crm-connector"], decisions: "DECISIONS 28, 51, 173" },
  { id: "assign", title: "Assignment", kind: "process", panel: 2, built: true, above: ["Goes to the first", "eligible partner with", "room, in project order"], below: ["A partner that", "delivers the benefit,", "has room and is in", "good standing"],
    is: "A work order is handed to the partner who will deliver it.",
    rules: ["A project lists its partners in order. The first one that can take the work gets it.", "A partner is eligible when it is active, in good standing and delivers the benefit.", "A workflow can assign by itself, or only suggest and wait for a person.", "Each piece of work records the agreement in force the day it is assigned, if there is one. An agreement is never required."],
    needs: ["At least one eligible partner", "Room with that partner for the work", "The project says which partners deliver"], wrong: "Work with nobody to go to waits, with the reason, for a person to decide.", code: ["modules/08-assignment"], decisions: "DECISIONS 154, 170, 183, 343" },
  { id: "confirm", title: "Confirmation", kind: "process", panel: 3, built: true, above: ["The partner has a set", "time to accept or", "refuse. A refusal", "needs a reason"], below: ["The partner answers,", "or staff answer", "on its behalf"],
    is: "The partner accepts or refuses the work it has been given.",
    rules: ["The partner has a set time to answer. The workflow decides how long.", "A refusal needs a reason, and sends the work back to Assignment.", "Work left unanswered is reminded, and can move to another partner.", "The work carries on while it waits for an answer. A refusal sends it back to Assignment, for another partner."],
    needs: ["The partner answers, or the organisation answers on its behalf"], wrong: "A refusal returns the work to Assignment with the reason. No answer leads to reminders, then a move.", code: ["modules/11-confirmation"], decisions: "DECISIONS 139, 254, 326, 346" },
  { id: "allocate", title: "Allocation", kind: "stage", panel: 4, built: true, above: ["Fills an open place,", "least funded first,", "or creates an outcome"], below: ["An approved", "beneficiary with a", "place still open"],
    is: "The work is matched to who or what it will help: a beneficiary who needs funding, or an outcome such as a well or a house.",
    rules: ["A returning sponsor's previous beneficiary comes first, then the partner's own, then the least funded.", "A place kept for a sponsor who may renew is not given to anyone else.", "Several gifts can share one outcome until it is fully funded."],
    needs: ["An approved beneficiary for the benefit", "An open place, or an outcome to create"], wrong: "Work with nobody to fund waits, and says why.", code: ["modules/09-allocation"], decisions: "DECISIONS 175, 340, 341" },
  { id: "delivery", title: "Delivery", kind: "stage", panel: 4, built: true, above: ["The work is done in", "phases, each with", "its own due day"], below: ["Phases set on", "the workflow, if it", "has any"],
    is: "The partner does the work, one phase at a time, for example survey and then build.",
    rules: ["Each phase falls due a set time after the one before it.", "Late is a warning. Nothing moves by itself.", "A shared outcome starts only once it is fully funded."],
    needs: ["Phases defined on the workflow, if it has any"], wrong: "A phase past its day is marked late and the partner is reminded.", code: ["modules/12-progress"], decisions: "DECISIONS 232, 316, 342" },
  { id: "review", title: "Review", kind: "process", panel: 5, built: true, flag: "approve", above: ["Only when the workflow", "asks for it. A rejection", "needs a reason"], below: ["A person allowed", "to review"],
    is: "The organisation checks the work and approves it, or rejects it.",
    rules: ["Only workflows that ask for a review have this step.", "Approving moves the work on. Rejecting needs a reason.", "A rejection opens the last phase again for the partner, who sees the reason."],
    needs: ["A person with permission to review"], wrong: "Rejected work goes back to the partner with a new last day.", code: ["modules/12-progress"], decisions: "DECISIONS 320, 322, 326" },
  { id: "report", title: "Report", kind: "stage", panel: 6, built: true, above: ["Progress is reported", "to the donor. Repeats", "on the workflow's cycle"], below: ["A reporting cycle", "A report template", "A way to reach", "the donor"],
    is: "The donor is sent a progress report on what their gift has achieved so far. A gift that keeps being paid is reported on again each cycle.",
    rules: ["The donor is told how their gift is progressing.", "For a gift that keeps being paid, the next report falls due one cycle after the last round finished.", "What the report says comes from its template: the workflow's own choice, else a default picked from what the workflow is. This step only decides when it is due, and that it is sent.", "The repeat ends when the payments end or the reporting term is over."],
    needs: ["A reporting cycle set on the workflow", "A report template", "A way to reach the donor, through the CRM"], wrong: "A report that cannot be sent stays due, so nothing is lost. Today a person records that it was sent.", code: ["modules/12-progress", "modules/22-templates"], decisions: "DECISIONS 317, 319, 339, 351" },
  { id: "complete", title: "Complete", kind: "stage", panel: 6, built: true, above: ["Closes this round.", "A one-off gift is", "fulfilled here"], below: ["A fulfilled stage", "chosen on the", "workflow"],
    is: "A round of reporting is finished. A gift paid once is fulfilled here, and a gift that keeps being paid waits for its next report.",
    rules: ["Closes the current round of reporting.", "Fulfilled is the stage the workflow names: allocated, delivered or complete.", "A batch is closed by a person once every piece of work in it is complete."],
    needs: ["The workflow says which stage counts as fulfilled"], wrong: "If the plan is cancelled, the allocation ends and the gift leaves the repeat.", code: ["modules/12-progress"], decisions: "DECISIONS 316, 319" },
  { id: "feedback", title: "Feedback", kind: "stage", panel: 7, built: false, flag: "feedback", above: ["The donor is asked how", "it went, and may be", "invited to give again"], below: ["A feedback template", "A way to reach", "the donor"],
    is: "The donor is asked for their appraisal: how their experience was, and whether they were satisfied with the service. It is also the chance to invite them to continue the relationship.",
    rules: ["The donor is asked how their experience was and whether they were satisfied.", "It is a moment to invite them to keep giving, or to take part again.", "What is asked or offered comes from the template: the workflow's own choice, else the default Feedback request. This step only decides when it happens, and that it is sent.", "Whether a workflow asks for feedback at all is set on the workflow."],
    needs: ["A feedback template", "A way to reach the donor, through the CRM"], wrong: "Nothing is sent yet. A person records that feedback was asked for.", code: ["modules/12-progress", "modules/22-templates"], decisions: "DECISIONS 232, 351" },
];

// The steps that open a settings panel (more than one can share a panel: Allocation and Delivery, Report and Complete).
export const stepsOfPanel = (panel: number): FlowStep[] => FLOW_STEPS.filter((s) => s.panel === panel);
// The reporting loop (panel 8) is read through the Report step.
export const stepsToRead = (panel: number): FlowStep[] => stepsOfPanel(panel === 8 ? 6 : panel).filter((s) => panel !== 8 || s.id === "report");

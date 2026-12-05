/**
 * assessment.ts
 *
 * What it does: the scored assessment of an organisation's governance (DECISIONS 515): five pillars (leadership, finance, safeguarding, programme quality, compliance), each with gates of questions answered Yes, No or Unable to say. It gives a score out of 100, a tier, the score of each pillar, the weak gates and what to do about each, by urgency.
 * Who calls it: profile.ts (an organisation assesses itself) and files.ts (a funder assesses a fundee or a partner), and the screens. Depends on: nothing. Pure.
 * Data flow: the answers by question id in; the score, tier, pillar scores and improvement plan out.
 *
 * Rules:
 * - Rule: a Yes earns the question's points, Unable to say earns half, a No earns none. So a higher score is always better. (The prototype this came from counted the other way in one of its two versions, which rated a perfect organisation as at risk.)
 * - Rule: a question marked `bad` asks about something that should not be there (an open regulatory warning), so there No earns the points.
 * - Rule: the wording names no country's regulator, so it fits an organisation registered anywhere.
 * - Rule: a tier is given only once every question is answered. Until then the score is shown as "so far".
 */

export type Answer = "yes" | "no" | "unable";
export interface Question { id: string; text: string; points: number; bad?: boolean }
export interface Gate { id: string; title: string; fix: string; urgency: 1 | 2 | 3; questions: readonly Question[] }
export interface Pillar { id: string; name: string; about: string; gates: readonly Gate[] }

const q = (id: string, text: string, points: number, bad = false): Question => ({ id, text, points, ...(bad ? { bad } : {}) });

export const PILLARS: readonly Pillar[] = [
  { id: "leadership", name: "Leadership and accountability", about: "Oversight by a board or trustees, conflicts of interest, direction.", gates: [
    { id: "1.1", title: "Board or trustee structure", urgency: 1, fix: "Set up a board or trustee body with independent members, and keep minutes of its meetings.", questions: [q("1.1a", "Is there a board or trustee body with at least two independent members?", 4), q("1.1b", "Do its members attend, with attendance recorded?", 2), q("1.1c", "Are there minutes of its meetings from the last 12 months?", 1)] },
    { id: "1.2", title: "Conflicts of interest", urgency: 1, fix: "Write a conflict of interest policy, and record declared conflicts in the minutes.", questions: [q("1.2a", "Is there a written conflict of interest policy?", 3), q("1.2b", "Are conflicts declared and recorded in the minutes?", 2), q("1.2c", "Is it clear how a conflict is handled?", 1)] },
    { id: "1.3", title: "Accountability of senior management", urgency: 1, fix: "Give the chief executive a written role, answerable to the board, with a yearly review.", questions: [q("1.3a", "Is there a named chief executive, director or equal?", 3), q("1.3b", "Is that person formally answerable to the board?", 2), q("1.3c", "Does the board review that person's performance?", 1)] },
    { id: "1.4", title: "Direction", urgency: 2, fix: "Write down the strategy and the organisation's values, and review them with the board each year.", questions: [q("1.4a", "Is there a written strategic plan?", 3), q("1.4b", "Does the board review it each year?", 2), q("1.4c", "Are the organisation's values written down?", 1)] },
  ] },
  { id: "finance", name: "Financial management and health", about: "Accounts, controls, reserves and how money is safeguarded.", gates: [
    { id: "2.1", title: "Financial reporting", urgency: 1, fix: "Produce yearly accounts, have them independently audited or examined, and file them on time.", questions: [q("2.1a", "Are yearly accounts or financial statements produced?", 4), q("2.1b", "Are they independently audited or examined?", 2), q("2.1c", "Are they filed on time with the regulator?", 2)] },
    { id: "2.2", title: "Financial controls", urgency: 1, fix: "Separate who approves, who pays and who records; write a finance policy; reconcile the bank every month.", questions: [q("2.2a", "Are approving, paying and recording done by different people?", 3), q("2.2b", "Is there a written finance policy?", 2), q("2.2c", "Is the bank reconciled monthly or quarterly?", 2), q("2.2d", "Is there a person whose job is finance?", 1)] },
    { id: "2.3", title: "Financial health", urgency: 2, fix: "Write a reserves policy, spread the sources of income, and have the board approve a yearly budget.", questions: [q("2.3a", "Are the accounts free of a deficit, or is there a recovery plan?", 3), q("2.3b", "Is there a reserves policy, with reserves held?", 3), q("2.3c", "Does no single funder give more than 40% of income?", 2), q("2.3d", "Does the board approve a yearly budget?", 1)] },
  ] },
  { id: "safeguarding", name: "Safeguarding and duty of care", about: "Protecting children and adults at risk: policy, practice, recruitment.", gates: [
    { id: "3.1", title: "Safeguarding policy", urgency: 1, fix: "Write or renew the safeguarding policy, have the board approve it, and make it available to staff and to the people served.", questions: [q("3.1a", "Is there a written safeguarding policy?", 4), q("3.1b", "Has the board reviewed and approved it?", 2), q("3.1c", "Can staff and the people served read it?", 2)] },
    { id: "3.2", title: "Safeguarding practice", urgency: 1, fix: "Name a safeguarding lead, train all staff, and keep a record of concerns and what was done.", questions: [q("3.2a", "Is there a named safeguarding lead?", 3), q("3.2b", "Do all staff have safeguarding training?", 3), q("3.2c", "Is there a way to report a concern?", 2), q("3.2d", "Are incidents recorded and followed up?", 1)] },
    { id: "3.3", title: "Recruitment and vetting", urgency: 1, fix: "Check backgrounds and references before anyone starts, and write it into the recruitment policy.", questions: [q("3.3a", "Are background checks done (a criminal record check or its local equal)?", 4), q("3.3b", "Are references taken and kept before a person starts?", 2), q("3.3c", "Does the recruitment policy carry safeguarding requirements?", 2)] },
  ] },
  { id: "programme", name: "Programme quality and evidence", about: "Design, monitoring, and proof of what changed.", gates: [
    { id: "4.1", title: "Programme design", urgency: 2, fix: "Write down each programme's objectives and how they follow from an assessment of need.", questions: [q("4.1a", "Are programme objectives written down?", 3), q("4.1b", "Is there a results framework or theory of change?", 2), q("4.1c", "Do programmes follow from a recorded assessment of need?", 2)] },
    { id: "4.2", title: "Monitoring and learning", urgency: 2, fix: "Collect activity data regularly, ask the people served for feedback, and review what is found.", questions: [q("4.2a", "Is activity data collected regularly?", 3), q("4.2b", "Is feedback collected from the people served?", 3), q("4.2c", "Are monitoring findings written down and reviewed?", 2), q("4.2d", "Is monitoring used to improve the work?", 1)] },
    { id: "4.3", title: "Evidence of outcomes", urgency: 3, fix: "Measure outcomes as well as activities, compare them with the targets, and share evaluations.", questions: [q("4.3a", "Are outcomes measured, not only activities?", 3), q("4.3b", "Is there written evidence of outcomes achieved?", 3), q("4.3c", "Are evaluation reports produced and shared?", 2), q("4.3d", "Are results compared with the planned targets?", 1)] },
  ] },
  { id: "compliance", name: "Compliance and risk", about: "Registration, financial crime, and the risks of running the work.", gates: [
    { id: "5.1", title: "Regulatory standing", urgency: 1, fix: "Keep the registration current, file every return on time, and close any open warning.", questions: [q("5.1a", "Is the organisation registered with the regulator of its country?", 3), q("5.1b", "Are its returns filed on time?", 3), q("5.1c", "Is there an open regulatory warning or compliance issue?", 2, true)] },
    { id: "5.2", title: "Fraud and financial crime", urgency: 1, fix: "Screen trustees and key staff against sanctions lists, assess the risk of fraud, and give staff a way to raise a concern.", questions: [q("5.2a", "Are trustees and key staff screened against sanctions and politically exposed persons lists?", 3), q("5.2b", "Is there a written assessment of fraud risk?", 2), q("5.2c", "Is there a way to raise a concern in confidence (whistleblowing)?", 2), q("5.2d", "Is there an anti-bribery and anti-corruption policy?", 1)] },
    { id: "5.3", title: "Operational risk", urgency: 2, fix: "Keep a risk register, plan who steps in for key people, and hold the right insurance.", questions: [q("5.3a", "Is it written down which key people the work depends on?", 3), q("5.3b", "Is there a register of operational risks?", 2), q("5.3c", "Is there a plan for who succeeds key people?", 2), q("5.3d", "Is there suitable insurance?", 2)] },
  ] },
];

export const ALL_QUESTIONS: readonly Question[] = PILLARS.flatMap((p) => p.gates.flatMap((g) => [...g.questions]));
export const isAnswer = (v: unknown): v is Answer => v === "yes" || v === "no" || v === "unable";
export type Answers = Record<string, Answer>;

// What one answer earns.
const earned = (qn: Question, a: Answer | undefined): number => (a === undefined ? 0 : a === "unable" ? qn.points / 2 : (a === "yes") !== (qn.bad === true) ? qn.points : 0);

export type Tier = 1 | 2 | 3 | 4;
export const TIERS: Record<Tier, { label: string; means: string }> = {
  1: { label: "Strong", means: "Governance is strong. Ready to fund or be funded on standard terms." },
  2: { label: "Functional", means: "Governance works, with gaps that can be closed in 3 to 6 months. Standard terms with conditions." },
  3: { label: "Gaps", means: "Significant weaknesses. Closer monitoring, smaller instalments and a support plan." },
  4: { label: "At risk", means: "Governance is a material risk. Do not proceed until the urgent gaps are closed." },
};
export const tierOf = (score: number): Tier => (score >= 90 ? 1 : score >= 75 ? 2 : score >= 60 ? 3 : 4);

export interface Assessed {
  answered: number; total: number; complete: boolean;
  score: number; // out of 100, of everything asked
  tier: Tier | null; // only once complete
  pillars: { id: string; name: string; score: number; max: number; pct: number }[];
  gaps: { gate: string; title: string; pillar: string; fix: string; urgency: 1 | 2 | 3 }[]; // an answered gate under 70% of its points
}

export function assess(answers: Answers): Assessed {
  const max = ALL_QUESTIONS.reduce((n, x) => n + x.points, 0);
  let got = 0;
  const gaps: Assessed["gaps"] = [];
  const pillars = PILLARS.map((p) => {
    let pGot = 0, pMax = 0;
    for (const g of p.gates) {
      const gMax = g.questions.reduce((n, x) => n + x.points, 0);
      const gGot = g.questions.reduce((n, x) => n + earned(x, answers[x.id]), 0);
      const touched = g.questions.some((x) => answers[x.id] !== undefined);
      if (touched && gGot / gMax < 0.7) gaps.push({ gate: g.id, title: g.title, pillar: p.name, fix: g.fix, urgency: g.urgency });
      pGot += gGot; pMax += gMax;
    }
    got += pGot;
    return { id: p.id, name: p.name, score: Math.round(pGot * 10) / 10, max: pMax, pct: Math.round((pGot / pMax) * 100) };
  });
  const answered = ALL_QUESTIONS.filter((x) => answers[x.id] !== undefined).length;
  const complete = answered === ALL_QUESTIONS.length;
  const score = Math.round((got / max) * 100);
  return { answered, total: ALL_QUESTIONS.length, complete, score, tier: complete ? tierOf(score) : null, pillars, gaps: gaps.sort((a, b) => a.urgency - b.urgency || a.gate.localeCompare(b.gate)) };
}

export const URGENCY_WORDS: Record<1 | 2 | 3, string> = { 1: "Within 4 weeks", 2: "Within 3 months", 3: "Within 6 months" };

/** One answer set or taken away. An unknown question or answer is refused. */
export function setAnswer(answers: Answers, question: unknown, answer: unknown): { value: Answers } | { error: string } {
  if (typeof question !== "string" || !ALL_QUESTIONS.some((x) => x.id === question)) return { error: "That question is not part of the assessment." };
  if (answer === "" || answer === null) { const { [question]: _gone, ...rest } = answers; return { value: rest }; }
  if (!isAnswer(answer)) return { error: "Answer Yes, No or Unable to say." };
  return { value: { ...answers, [question]: answer } };
}
